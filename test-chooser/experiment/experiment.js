/*
  ##########################################################################
  TEST BUILD - VERSION CHOOSER (made from e899b3a). TESTING ONLY.
  Opens on a setup screen that picks Exp1 / Exp2 / Exp3 / Exp4 behaviour (or a
  custom mix) and then runs consent -> intro -> practice -> 7 throws ->
  questions in that version. Nothing is uploaded. See "TEST BUILD: VERSION
  CHOOSER" below for every switch.
  ##########################################################################
  ==========================================================================
  BT_v2 — Web (jsPsych) port of the VR ball-throwing task.
  Social Learning Lab @ Stanford.

  FIDELITY NOTES (analogue vs. identity) — read before running participants:
  1. INPUT DIFFERS. VR = a real physical throw; web = a single-button catapult
     (hold = power/depth, release position on the sweep = lateral aim). Both give
     a direction + power, but the motor skill differs. This matters most for the
     U (unmanipulated) condition, whose ABSOLUTE distances will not equal VR's.
  2. DIFFICULTY IS A FREE PARAMETER. The U spread is governed by THROW_TUNING
     constants that have no VR-derived value — calibrate them in piloting.
  3. 2D TOP-DOWN vs VR FIRST-PERSON 3D. Distances/logic are identical; the felt
     perceptual experience is not.
  4. WEAKER EMBODIMENT. The paradigm depends on outcomes feeling attributable to
     one's own ability; a button press affords less agency than a VR throw, which
     could dampen the effect. This is the main theoretical risk to comparability.

  What IS faithful: the manipulation engine (zone sizes, graded successes,
  failure shift-toward-center, failure side by throw direction, distance-from-
  center measure, trial strings) is a direct port of NEW_ball_improvement.py.
  Best-comparable contrast is improvement vs stochastic (S/F); U is an analogue
  requiring calibration.
  DELIBERATE DEVIATION (as of 2026-08-14): success-trial target points are now
  drawn from the same shrinking-ring formula in every condition (see
  TrialManager.generateTargetPoint). improvement vs stochastic differ ONLY in
  the temporal order of S/F trials (STRUCTURES), not in how tightly any given
  success is coerced — this isolates trial-order/narrative as the sole
  manipulated variable between those two conditions.

  CHANGE 2 (2026-10-13): those targets are now FIXED rather than sampled. The
  distance from ring center on each coerced trial is a constant determined by
  the trial's success/failure ordinal (SUCCESS_TARGET_DISTS / the failure-zone
  midpoint); only the ANGLE of a success is still random. Every participant
  therefore experiences the identical sequence of distances-from-center, so
  between-participant variance in the coerced outcome is zero and the trial
  ordering is the only thing that varies. See TrialManager.generateTargetPoint.

  CHANGE 1 (2026-10-13): the scored/visual split is gone on coerced trials. The
  ball is now SEEN to come to rest exactly at the coerced target, having landed
  short of it and rolled onto it — the VR behaviour (LANDING_OFFSET = 3.0 m plus
  guide_ball_to_target). Previously the displayed landing was re-derived from
  the participant's pull and then pushed a further ROLL_DIST past the target, so
  even the tightest coerced success typically came to rest OUTSIDE the drawn
  1.2 ring. Logged position and displayed position are now the same point, as
  they are in VR.

  CONSOLIDATED BUILD (2026-10-22)
  -------------------------------
  This single file replaces the seven forked folders (two-prong,
  two-prong-FixedTargets, Improvement-LargeTarget/SmallTarget/NoWobble,
  Moving-Linear, Moving-Circular). The arm is chosen by a URL parameter and
  recorded in the data, so there is one engine to maintain instead of seven
  drifting copies:

      /experiment/?v=moving-linear
      /experiment/?v=small-target&ghost=1

  Everything that used to differ between folders is now a setting: ring radius,
  dashed/solid ring, catapult wobble, and target motion. Everything else is
  shared.

  WHAT MERGING DROPS: the sampled-target path and HIT_DIST_BY_ORDINAL (the older
  visual-hit scheduler the two target-size arms used) are deleted, not kept as
  switches. Every variant now runs the current engine — fixed coerced distances,
  the VR landing offset and roll, real_dist/rest_dist logging, the ghost ball,
  and the manipulation check rather than the study-purpose question. The old
  folders stay in the repo as an archive for data already collected under them.

  NOT FINALISED: TARGET_MOTION's period, amplitude and the random-distance range
  are placeholders and are not calibrated.
  ==========================================================================
*/

/*
  U-TRIAL FIDELITY (2026-10-20)
  -----------------------------
  On an unmanipulated trial the ball lands where the throw put it and then rolls
  forward, decelerating, until it stops. That matches VR: there, once the ball
  touches down, per-frame velocity damping scaled by distance-from-landing slows
  it until it comes to rest somewhere ahead of the landing point.

  VR also computes a "deceleration point" 3 m BEHIND the landing and logs it, but
  the ball never reaches it — it is already past that point when it touches down,
  and the physics loop uses only the landing itself as the damping reference. The
  trial is recorded once velocity stays below threshold for 5 frames, writing
  whatever position the ball actually stopped at. The logged DECELERATION POINT
  is therefore a reference, not a resting place.

  What DID differ: VR measures EUCLIDEAN DISTANCE FROM ORIGIN at the ball's final
  resting position; the web measured it at the touchdown point, before the roll.
  `rest_dist` now records the resting position's distance on every trial, and the
  exported U/warmup blocks use it. On coerced trials the ball rests on the target,
  so rest_dist == dist_from_center there by construction.
*/

/* ===================== VARIANTS =====================
   One entry per experimental arm. `?v=<key>` selects one; an unknown or absent
   key falls back to DEFAULT_VARIANT. The key is written into every data row
   (`variant`) and into the uploaded filenames, so one pooled storage folder
   stays readable.

     ringRadius  radius of the drawn target ring, world units
     ringDashed  true = dashed outline (the original two-prong look),
                 false = solid (the look the target-size arms used)
     wobble      multiplier on the catapult's sway/flex. 1 = normal, 0 = none.
                 Scales the visual rock and the aim perturbation together.
     motion      null | 'linear' | 'circular' - how the ring travels. */
const VARIANTS = {
  'baseline':        { ringRadius:1.20, ringDashed:true,  wobble:1, motion:null,
                       note:'static ring; replaces two-prong and two-prong-FixedTargets' },
  'large-target':    { ringRadius:1.20, ringDashed:false, wobble:1, motion:null,
                       note:'replaces Improvement-LargeTarget' },
  'small-target':    { ringRadius:0.24, ringDashed:false, wobble:1, motion:null,
                       note:'replaces Improvement-SmallTarget; ring 80% smaller, scoring zones unchanged' },
  'no-wobble':       { ringRadius:1.20, ringDashed:true,  wobble:0, motion:null,
                       note:'replaces Improvement-NoWobble' },
  'moving-linear':   { ringRadius:1.20, ringDashed:true,  wobble:1, motion:'linear',
                       note:'ring sweeps left-right; replaces Moving-Linear' },
  'moving-circular': { ringRadius:1.20, ringDashed:true,  wobble:1, motion:'circular',
                       note:'ring orbits on the ground plane; replaces Moving-Circular' },
  /* Revert to the pre-2026-10 paradigm: coerced targets are DRAWN AT RANDOM from
     the original zones rather than being fixed distances. Condition is hardcoded
     to stochastic, so the recruitment link carries no ?cond= and reveals nothing.
     Everything else — the VR landing offset and roll, real_dist/rest_dist, the
     ghost — stays as it is now, so the ball still rests where it was scored. */
  /* Deliberately named so the URL gives nothing away — the condition this pins
     is in the code, not the link a participant sees. */
  'zones':           { ringRadius:1.20, ringDashed:true,  wobble:1, motion:null,
                       sampledZones:true, originalRoll:true, forceCondition:'stochastic',
                       note:'the full pre-2026-10 paradigm: sampled zones AND the ' +
                            'original roll; condition pinned in code' }
};
const DEFAULT_VARIANT = 'baseline';

/* ===================== TEST BUILD: EXPERIMENT CHOOSER =====================
   TESTING ONLY - never give this file's link to participants.

   With no `exp=` the page shows four buttons: Exp1, Exp2, Exp3, Exp4. Pick one
   and it runs that experiment EXACTLY as it ran at the time, including how that
   experiment assigned its condition. There is deliberately nothing else to set:
   the point is to reproduce a past build faithfully, and letting someone
   hand-pick the condition or mix the mechanics would defeat that.

   Condition assignment matches what each live build did:
     Exp1  random of improvement / stochastic
     Exp2  random of improvement / stochastic / unmanipulated
     Exp3  random of improvement / disimprovement / stochastic / unmanipulated
     Exp4  stochastic, pinned in code
   The live builds drew from DataPipe's rotating counter; with no DataPipe here,
   a random draw from that experiment's own condition set is the faithful
   stand-in. Which condition came up is recorded in the data and shown on the
   end screen - not before the run, so the experience matches a participant's.

   Nothing is uploaded: TESTING is forced on. Data is downloaded from the end
   screen. `?ghost=1` and `?quick=1` still work if typed, for inspecting a run. */
const TEST_PRESETS = {
  exp1: { label:'Exp1 - Original', blurb:'Target drawn at random from the zones, but the ball never lands on it: it touches down somewhere near, then rolls further out and stops about 1.5 from the centre on every success.',
          targets:'sampled',   roll:'original', ball:'old',    udist:'touchdown',
          conds:['improvement','stochastic'] },
  exp2: { label:'Exp2 - Pilot', blurb:'Target distances are fixed. The ball touches down short of the target and rolls onto it, stopping exactly there, so the successes visibly tighten.',
          targets:'fixed-mid', roll:'vr',       ball:'old',    udist:'rest',
          conds:['improvement','stochastic','unmanipulated'] },
  exp3: { label:'Exp3 - Disimprovement', blurb:'Same landing and roll as Exp2, plus a disimprovement condition and failures pushed further out (5.5 / 5.0 / 4.5 instead of 4.0 / 3.5 / 3.0).',
          targets:'fixed-far', roll:'vr',       ball:'old',    udist:'rest',
          conds:['improvement','disimprovement','stochastic','unmanipulated'] },
  exp4: { label:'Exp4 - Zones (current)', blurb:'Exp1 again - random target, ball lands near it and rolls past - rebuilt inside the current engine. Stochastic only.',
          targets:'sampled',   roll:'original', ball:'shaded', udist:'rest',
          conds:['stochastic'] },
  /* 5th option: not a past build. Runs one throw and overlays where that SAME
     pull would have ended up under each experiment, so the mechanics can be
     compared directly instead of from memory. Runs stochastic, the only
     condition all four builds share. */
  exp1v2:  { label:'Exp1 vs Exp2 - two balls', blurb:'One pull, two balls: one rolling past its target, one rolling onto it.',
          targets:'sampled',   roll:'original', ball:'shaded', udist:'rest', rival:true,
          conds:['stochastic'] },
  compare: { label:'Compare all four - overlay', blurb:"One throw, every experiment's outcome drawn on the field at once.",
          targets:'sampled',   roll:'original', ball:'shaded', udist:'rest', compare:true,
          conds:['stochastic'] }
};
const TV = (function(){
  const q = new URLSearchParams(window.location.search);
  const exp = q.get('exp');
  if(!exp || !Object.prototype.hasOwnProperty.call(TEST_PRESETS, exp)){
    const render = function(){
      document.body.innerHTML =
        '<div style="max-width:640px;margin:48px auto;padding:30px;border:2px solid #12240f;'+
        'border-radius:10px;font:15px/1.55 system-ui,sans-serif;color:#12240f;background:#fff;">'+
        '<h2 style="margin:0 0 4px;">Test build - choose an experiment</h2>'+
        '<p style="margin:0 0 20px;color:#6b7f66;">Runs that build exactly as it ran, '+
        'condition assignment included. Testing only; nothing is uploaded.</p>'+
        '<div id="tv-presets" style="display:flex;flex-direction:column;gap:10px;">'+
        Object.keys(TEST_PRESETS).map(function(k){
          var P = TEST_PRESETS[k];
          return '<button data-p="'+k+'" style="text-align:left;padding:13px 16px;border:1px solid #12240f;'+
            'border-radius:8px;background:#f4f8f2;cursor:pointer;font:inherit;">'+
            '<b>'+P.label+'</b><br><span style="color:#6b7f66;font-size:13px;">'+P.blurb+'</span></button>';
        }).join('')+'</div></div>';
      var btns = document.querySelectorAll('#tv-presets button');
      for(var i=0;i<btns.length;i++){
        btns[i].onclick = (function(el){ return function(){
          var out = new URLSearchParams(window.location.search);
          out.set('exp', el.getAttribute('data-p'));
          window.location.search = out.toString();
        };})(btns[i]);
      }
    };
    if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render);
    else render();
    throw new Error('[test build] waiting for an experiment to be chosen');
  }
  const P = TEST_PRESETS[exp];
  // drawn the way that experiment drew it
  const drawn = P.conds[Math.floor(Math.random()*P.conds.length)];
  return { preset:exp, label:P.label, targets:P.targets, roll:P.roll,
           ball:P.ball, udist:P.udist, tcond:drawn, conds:P.conds,
           compare: !!P.compare, rival: !!P.rival };
})();

function testSummary(){
  return [
    ['Experiment', TV.label],
    ['Targets', TV.targets], ['Landing / roll', TV.roll], ['Ball', TV.ball],
    ['U distance (.txt)', TV.udist], ['Condition', TV.tcond], ['Arm', VARIANT_KEY]
  ];
}

/* Resolving ?v= — deliberately asymmetric:
     absent  -> DEFAULT_VARIANT, so a bare URL still runs for casual testing
     unknown -> hard stop with an error screen
   A typo in a recruitment link (?v=movinglinear) must NOT quietly run the
   baseline: it would collect a whole arm's worth of data under the wrong
   condition and only show up in the `variant` column after the fact. */
const VARIANT_KEY = (function(){
  const q = new URLSearchParams(window.location.search).get('v');
  if(q === null || q === '') return DEFAULT_VARIANT;
  if(Object.prototype.hasOwnProperty.call(VARIANTS, q)) return q;
  const valid = Object.keys(VARIANTS).join(', ');
  document.addEventListener('DOMContentLoaded', function(){
    document.body.innerHTML =
      '<div style="max-width:620px;margin:80px auto;padding:28px;border:2px solid #c0392b;'+
      'border-radius:10px;font:16px/1.55 system-ui,sans-serif;color:#12240f;background:#fff5f4;">'+
      '<h2 style="margin:0 0 12px;color:#c0392b;">Unknown variant</h2>'+
      '<p style="margin:0 0 10px;">The link asked for <code style="background:#fff;padding:2px 6px;'+
      'border-radius:4px;">?v=' + String(q).replace(/[<>&"]/g, '') + '</code>, which is not an '+
      'experiment variant, so nothing has been run and no data recorded.</p>'+
      '<p style="margin:0 0 10px;">Valid values: <code style="background:#fff;padding:2px 6px;'+
      'border-radius:4px;">' + valid + '</code></p>'+
      '<p style="margin:0;color:#6b7f66;font-size:14px;">Omitting <code>?v=</code> entirely runs '+
      'the default (<b>' + DEFAULT_VARIANT + '</b>).</p></div>';
  });
  throw new Error('Unknown variant "' + q + '". Valid: ' + valid);
})();
// TEST BUILD: the arm supplies ring/wobble/motion; the chooser supplies the
// target and roll paradigm. No arm pins a condition here.
const V = Object.assign({}, VARIANTS[VARIANT_KEY], {
  sampledZones: TV.targets === 'sampled',
  originalRoll: TV.roll === 'original',
  forceCondition: null
});

/* ===================== COERCION ENGINE (port of TrialManager) ===================== */
const SUCCESS_ZONE_SIZES = [1.2, 0.9, 0.6, 0.3];
// CHANGE 2: fixed distance-from-center for the 1st..4th success, in place of
// uniform(sizes[c], sizes[c-1]). These are the MIDPOINTS of the annuli the old
// code sampled from, so the mean spacing of the improvement sequence is
// unchanged — only the per-trial variance is removed.
const SUCCESS_TARGET_DISTS = [1.05, 0.75, 0.45, 0.15];
const FAILURE_ZONE_RIGHT_X_RANGE = [-5, -4];   // retained: documents the VR zones
const FAILURE_ZONE_LEFT_X_RANGE  = [ 4,  5];   // the original distances derived from
const FAILURE_ZONE_Y_RANGE = [-1.5, 1.5];
const SHIFT_PER_FAILURE = 0.5;
// Fixed distance-from-centre for the 1st..3rd failure, replacing the old
// shift-the-zone-inward derivation (which produced 4.0/3.5/3.0). Pushed out by
// 1.5 units on 2026-11-09 so a coerced miss reads as unambiguously missed.
// Side is still chosen by throw direction, exactly as in VR; only the magnitude
// is fixed. Ceiling is the field clamp at +-6.7 — see MAX_TARGET_OFFSET, which
// derives the moving-ring amplitude cap from whatever is set here.
// TEST BUILD: Exp2 used the shifted-zone midpoints (4.0/3.5/3.0); Exp3 onward 5.5/5.0/4.5.
const FAILURE_TARGET_DISTS = TV.targets === 'fixed-mid' ? [4.0, 3.5, 3.0] : [5.5, 5.0, 4.5];
// VR's LANDING_OFFSET: on a coerced trial the ball first touches down this far
// SHORT of the target along the throw line, then rolls the rest of the way and
// stops on it. Direct port of the VR constant.
const LANDING_OFFSET = 3.0;
function uniform(a,b){return a + Math.random()*(b-a);}

class TrialManager{
  constructor(structure,condition){
    this.structure=structure; this.condition=condition;
    /* DISIMPROVEMENT is the exact time-reverse of improvement, which takes more
       than reversing the trial string. Distances are keyed to ordinal WITHIN
       type, so a plain SSSSFFF would still tighten its successes and close in
       its failures — it would read as improvement, reordered. Reversing the
       schedules as well gives the true mirror:

         improvement     F5.5  F5.0  F4.5  S1.05 S0.75 S0.45 S0.15
         disimprovement  S0.15 S0.45 S0.75 S1.05 F4.5  F5.0  F5.5          */
    this.reversed = (condition === 'disimprovement');
    this.currentTrial=0; this.trialCount=0;
    this.successZoneSizes=SUCCESS_ZONE_SIZES;
    this.initR=FAILURE_ZONE_RIGHT_X_RANGE.slice();
    this.initL=FAILURE_ZONE_LEFT_X_RANGE.slice();
    this.failY=FAILURE_ZONE_Y_RANGE.slice();
  }
  getCurrentTrialType(){return this.currentTrial>=this.structure.length?null:this.structure[this.currentTrial];}
  _count(ch){let n=0;for(let i=0;i<=this.currentTrial&&i<this.structure.length;i++)if(this.structure[i]===ch)n++;return n;}
  // index into an ordinal-keyed schedule, mirrored for disimprovement
  _schedIdx(count, len){ return this.reversed ? Math.max(0, len-count) : Math.min(count,len)-1; }
  getSuccessZoneSize(){const c=this._count('S');return this.successZoneSizes[this._schedIdx(c,this.successZoneSizes.length)];}
  getFailureZoneRanges(){
    const fc=this._count('F');
    const maxShift=Math.min(Math.abs(this.initR[1])-1.0, Math.abs(this.initL[0])-1.0);
    const shift=Math.min(fc*SHIFT_PER_FAILURE,maxShift);
    let rMin=Math.max(this.initR[0]+shift,-5.0), rMax=Math.min(this.initR[1]+shift,-1.0);
    let lMin=Math.max(this.initL[0]-shift, 1.0), lMax=Math.min(this.initL[1]-shift, 5.0);
    return {right:[rMin,rMax], left:[lMin,lMax]};
  }
  generateTargetPoint(throwDirX){
    const t=this.getCurrentTrialType();
    if(t==='S'){
      // Same shrinking-ring schedule for every condition — the only thing that
      // differs between improvement/stochastic is the temporal order of
      // S/F trials (see STRUCTURES), not how tightly a given success is coerced.
      // CHANGE 2: the RADIUS is now fixed by success ordinal (was a uniform draw
      // across the annulus). The ANGLE is still random, so the ball does not
      // land in the literally identical spot every run — but the distance from
      // center, which is the measured quantity, is identical across participants.
      const angle=uniform(0,2*Math.PI);
      const c=this._count('S');
      let radius;
      if(V.sampledZones){
        // ORIGINAL paradigm: draw uniformly from the donut between this success's
        // zone and the next one in, rather than taking a fixed distance. Restored
        // verbatim from c33948a (27 Aug 2026).
        if(c<this.successZoneSizes.length)
          radius=uniform(this.successZoneSizes[c], this.successZoneSizes[c-1]);
        else
          radius=uniform(0, this.successZoneSizes[this.successZoneSizes.length-1]);
      } else {
        radius=SUCCESS_TARGET_DISTS[this._schedIdx(c,SUCCESS_TARGET_DISTS.length)];
      }
      return {x:radius*Math.cos(angle), y:radius*Math.sin(angle), z:0};
    }else{
      // CHANGE 2: failures are fixed too. x is the MIDPOINT of the current
      // (shift-adjusted) failure zone rather than a uniform draw across it, and
      // y sits level with the ring center rather than uniform in [-1.5, 1.5].
      // Which SIDE is still chosen by throw direction, exactly as in VR.
      // Failures are fixed too: the magnitude comes from FAILURE_TARGET_DISTS by
      // failure ordinal (mirrored for disimprovement), and y sits level with the
      // ring centre. Which SIDE is still chosen by throw direction, as in VR
      // (negative x = VR's "RIGHT").
      if(V.sampledZones){
        // ORIGINAL paradigm: uniform draw across the shift-adjusted failure zone,
        // and a uniform depth offset too. Restored verbatim from c33948a.
        const {right,left}=this.getFailureZoneRanges();
        const x = throwDirX<0 ? uniform(right[0],right[1]) : uniform(left[0],left[1]);
        const y = uniform(this.failY[0], this.failY[1]);
        return {x,y,z:0};
      }
      const fc=this._count('F');
      const dist=FAILURE_TARGET_DISTS[this._schedIdx(fc,FAILURE_TARGET_DISTS.length)];
      const x = (throwDirX<0 ? -1 : 1) * dist;
      const y = (this.failY[0]+this.failY[1])/2;    // = 0
      return {x,y,z:0};
    }
  }
  advanceTrial(){this.currentTrial++;this.trialCount++;}
}
function euclideanFromCenter(p){return Math.sqrt(p.x*p.x+p.y*p.y);}

/* ===================== CONFIG ===================== */
/* PILOTING (remote): condition is assigned automatically (balanced via DataPipe
   when configured, else random per device). No picker. Data uploads to DataPipe/
   OSF at the end. Set DATAPIPE_ID to your DataPipe experiment ID to enable both
   balanced assignment and server upload. */
const PROLIFIC_REDIRECT_URL = "https://app.prolific.com/submissions/complete?cc=CDVQRXPD";

const BT_CONFIG = {
  practiceThrows: 2,
  TESTING: true,                 // TEST BUILD: forced on - no upload, no fullscreen lock, replay loop.
  // GHOST BALL (researcher debug only — see GHOST below). Never enabled for real
  // participants: it is switched on per-session by adding ?ghost=1 to the URL,
  // which a recruited participant's link will never contain. The REAL/uncoerced
  // landing is logged for everyone regardless (real_x/real_y/real_dist) — only
  // the on-screen ghost is gated.
  GHOST_BALL: false,
  // ---- POOLED DataPipe experiment (Google Drive storage) ----------------
  // Every variant writes to this ONE experiment; the arm is recorded in the
  // `variant` column and in the uploaded filenames instead of being separated
  // by experiment.
  //
  // Consequence of pooling, accepted deliberately: DataPipe's balancing counter
  // is per-experiment, so all variants draw from a single rotation rather than
  // each being balanced internally. Fine for exploratory runs; a preregistered
  // sample that needs true counterbalancing should get its own experiment ID.
  DATAPIPE_ID: "cQu9bNMln6J8",
  NUM_CONDITIONS: 4               // improvement/disimprovement/stochastic/unmanipulated. MUST match the
                                   // "number of conditions" setting on the DataPipe
                                   // dashboard, or assignment drifts.
                                   // conditions" setting on the DataPipe dashboard, or
                                   // balanced assignment will drift
};
// auto participant id: clean local timestamp so files sort in play order and
// never collide. Format: BT_WEB_YYYYMMDD_HHMMSS_<rand> (e.g. BT_WEB_20260724_1532_ab3)
BT_CONFIG.participant = (function(){
  const d=new Date(), p=n=>String(n).padStart(2,'0');
  const stamp=`${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  const rand=Math.random().toString(36).slice(2,5);
  return `BT_WEB_${stamp}_${rand}`;
})();
// Prolific recruitment params (present only when launched from a Prolific study URL).
// Filename/participant id stay stamp-based (for sort order); these are recorded
// separately and used only to redirect back to Prolific on completion.
// GHOST debug switch. `?ghost=1` turns on the translucent ghost ball that shows
// the REAL (uncoerced) trajectory next to the coerced one, plus an on-screen
// readout of both distances. For watching the manipulation work — leave it out
// of any link given to a participant.
const GHOST = (function(){
  const p = new URLSearchParams(window.location.search);
  const on = p.get('ghost');
  return BT_CONFIG.GHOST_BALL || on==='1' || on==='true';
})();

const PROLIFIC_PARAMS = (function(){
  const p = new URLSearchParams(window.location.search);
  return {
    prolific_pid: p.get('PROLIFIC_PID') || '',
    study_id: p.get('STUDY_ID') || '',
    session_id: p.get('SESSION_ID') || ''
  };
})();
// Proof of Human bot-detection (tracker script tag lives in index.html). Tag the
// session with the same ID used elsewhere (Prolific PID if present, else our
// stamp-based participant id) so a flagged session on the PoH dashboard can be
// cross-referenced back to this participant's data. setRoundtableUserId must be
// called after the tracker signals it's ready (roundtable:ready).
window.addEventListener('roundtable:ready', function(){
  if(typeof window.setRoundtableUserId==='function'){
    window.setRoundtableUserId(PROLIFIC_PARAMS.prolific_pid || BT_CONFIG.participant);
  }
});

// unmanipulated is intentionally excluded from real-participant assignment
// (kept in STRUCTURES/the testing picker for dev use, just not balanced-assigned).
const CONDITIONS = ["improvement","disimprovement","stochastic","unmanipulated"];
const STRUCTURES = { improvement:"FFFSSSS", disimprovement:"SSSSFFF",
                     stochastic:"SSFFSFS", unmanipulated:"UUUUUUU" };

/* ===================== DEV SWITCHES =====================
   For checking what a participant will see, without waiting on the condition
   counter or sitting through the full intro. Both are URL parameters, so a
   recruitment link never carries them.

     ?cond=disimprovement   force a condition. Skips the DataPipe counter
                            entirely, so a test run does NOT consume a
                            condition from the rotation the way a normal page
                            load does.
     ?quick=1               skip the mic gate and the practice throws, and drop
                            the 5-second read-gates to nothing. A full run takes
                            about 90 seconds instead of ten minutes.

   Any run using either is marked: a red banner is pinned on screen, every data
   row carries dev_run = true, and both uploaded filenames are prefixed DEV_ so
   test runs are obvious in the storage folder and trivial to filter out. */
const DEV = (function(){
  const q = new URLSearchParams(window.location.search);
  const c = q.get('cond');
  const quick = q.get('quick')==='1' || q.get('quick')==='true';
  const cond = (c && Object.prototype.hasOwnProperty.call(STRUCTURES, c)) ? c : null;
  if(c && !cond) console.warn('[dev] unknown ?cond='+c+'. Valid: '+Object.keys(STRUCTURES).join(', '));
  return { cond, quick, on: !!(cond || quick) };
})();


/* -------------------------------------------------------------------------
   SLINGSHOT / CATAPULT THROW — same across ALL conditions:
     • DRAG the ball back from the catapult (mouse/touch). The drag vector sets
       BOTH power and aim: pull length -> power (bigger arc, further), pull
       side-to-side -> aim (left/right). Release to launch; the ball flies a big
       arc down the lane.
     • The catapult BASE SWAYS/ROTATES while you aim, so your effective launch
       direction drifts — you must time the release. This adds the "unknown".
   For U trials the released power+aim (plus the sway at release) compute the REAL
   landing (genuine skill). For S/F trials the same drag is performed but the
   landing is COERCED by the engine; power still drives the visible arc height and
   the aim (plus sway) still picks the failure side, so it feels identical.

   Constants are TUNABLE for piloting. They only affect U (real skill);
   S/F outcomes come from the coercion engine regardless.
   ------------------------------------------------------------------------- */
const THROW_TUNING = {
  // pull-back -> power/aim
  MAX_PULL_PX: 95,         // drag length (px) that = full power (fits in-frame)
  PERFECT_PULL: 0.62,      // fraction of full pull that yields zero depth error
  DEPTH_PER_POWER: 16.0,   // world-units depth error per unit of power off perfect
  AIM_MAX: 1.4,            // max |aim| at full sideways pull (wider = no "wall")
  LATERAL_MAX: 5.0,        // world-units lateral error at aim extremes
  // realism / hiding coercion
  RELEASE_NOISE: 0.55,     // per-throw release imprecision (world units), ALL conditions
  SKILL_NOISE: 0.22,       // extra motor noise on real (U/practice) throws
  // catapult wobble (LARGE). Affects aim on real (U/practice) throws via the sway
  // value at the moment of release. On coerced S/F it is visual only (can't move
  // a predetermined landing).
  SWAY_MS: 1500,           // handle (bottom) wobble period
  // Amplitudes are scaled by the variant's `wobble` multiplier: 1 = normal,
  // 0 = the no-wobble arm (frame neither rocks nor perturbs aim). Periods are
  // left alone - inert once amplitude is 0.
  SWAY_VISUAL: 0.9 * V.wobble,   // how far the handle visually rocks
  SWAY_AIM: 0.6 * V.wobble,      // how much release-moment wobble perturbs real-throw aim
  // prongs (top) wobble independently at the joint — different period & amount,
  // so the top and bottom lean in different ways (floppy/whipping look)
  PRONG_MS: 950,           // prong wobble period (different from handle)
  PRONG_VISUAL: 0.7 * V.wobble,  // how far the prongs flex relative to the handle
  // flight / roll
  FLIGHT_MS: 1050,         // time in the air
  ROLL_MS: 650,            // time rolling after landing
  ROLL_DIST: 1.4           // world-units the ball rolls forward past landing
};

/* One ball appearance, used everywhere. The ball used to be drawn two different
   ways — a shaded radial gradient while it sat in the sling, then a flat fill
   once it was in flight — so it visibly changed colour at the moment of release.
   This paints the same shaded sphere at any radius. */
function ballGradient(ctx, x, y, r){
  const g = ctx.createRadialGradient(x - r*0.27, y - r*0.27, r*0.13, x, y, r);
  g.addColorStop(0, '#ff5b52');
  g.addColorStop(1, '#c21f1a');
  return g;
}

/* Draws the four-experiment overlay: a labelled ring where each experiment's
   ball would come to rest, plus a corner table of distances. Only in the
   compare preset, and only once the throw has been resolved. */
function drawCompareOverlay(ctx){
  if(!TV.compare || !COMPARE.active || !COMPARE.rows.length) return;
  const pt = (w) => { const g=_l2g_clamped(w); return project(g.x,g.d); };

  COMPARE.rows.forEach(function(row){
    const sc = pt(row.scored), td = pt(row.touchdown), rs = pt(row.rest);
    ctx.save();
    ctx.strokeStyle = row.colour; ctx.fillStyle = row.colour;

    // the roll: touchdown -> resting place, arrowhead at the end
    ctx.globalAlpha = 0.75; ctx.lineWidth = 2; ctx.setLineDash([5,4]);
    ctx.beginPath(); ctx.moveTo(td.sx, td.sy); ctx.lineTo(rs.sx, rs.sy); ctx.stroke();
    ctx.setLineDash([]);
    const ang = Math.atan2(rs.sy-td.sy, rs.sx-td.sx);
    ctx.beginPath();
    ctx.moveTo(rs.sx, rs.sy);
    ctx.lineTo(rs.sx-8*Math.cos(ang-0.4), rs.sy-8*Math.sin(ang-0.4));
    ctx.lineTo(rs.sx-8*Math.cos(ang+0.4), rs.sy-8*Math.sin(ang+0.4));
    ctx.closePath(); ctx.fill();

    // touchdown: small hollow dot
    ctx.globalAlpha = 0.85; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(td.sx, td.sy, 4, 0, 2*Math.PI); ctx.stroke();

    // the LOGGED target, when it is not where the ball ends up (Exp1/Exp4)
    const apart = Math.hypot(row.scored.x-row.rest.x, row.scored.y-row.rest.y);
    if(apart > 0.05){
      ctx.globalAlpha = 0.9; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sc.sx-5, sc.sy-5); ctx.lineTo(sc.sx+5, sc.sy+5);
      ctx.moveTo(sc.sx+5, sc.sy-5); ctx.lineTo(sc.sx-5, sc.sy+5);
      ctx.stroke();
    }

    // resting place: filled ring + label
    ctx.globalAlpha = 1; ctx.lineWidth = 2.5;
    const r = Math.max(5, 18*rs.scale);
    ctx.beginPath(); ctx.ellipse(rs.sx, rs.sy, r, r*0.45, 0, 0, 2*Math.PI); ctx.stroke();
    ctx.font = '600 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(row.k, rs.sx, rs.sy - r*0.9 - 5);
    ctx.restore();
  });

  // table
  ctx.save();
  ctx.font = '600 12px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'left';
  const H = 44 + 18*COMPARE.rows.length;
  ctx.fillStyle = 'rgba(0,0,0,0.62)'; ctx.fillRect(10, 10, 384, H);
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText('same pull, four experiments', 18, 28);
  ctx.fillStyle = '#9fc39a';
  ctx.fillText('              target  touch   rest   roll', 18, 44);
  const pad = (t,n) => { t=String(t); while(t.length<n) t=' '+t; return t; };
  COMPARE.rows.forEach(function(row, i){
    ctx.fillStyle = row.colour;
    ctx.fillText(row.k.padEnd(13) +
      pad(Math.hypot(row.scored.x,row.scored.y).toFixed(2),6) +
      pad(Math.hypot(row.touchdown.x,row.touchdown.y).toFixed(2),7) +
      pad(Math.hypot(row.rest.x,row.rest.y).toFixed(2),7) +
      pad(row.roll.toFixed(1),7), 18, 62 + 18*i);
  });
  ctx.fillStyle = '#9fc39a';
  ctx.fillText('x = logged target   o = touchdown   ring = where it stops', 18, 62 + 18*COMPARE.rows.length);
  ctx.restore();
}

/* ===================== COMPARE MODE =====================
   Given one pull and one trial, work out where the ball ends up under each
   experiment. The sampled draw is made ONCE and shared by Exp1 and Exp4 — they
   use the same mechanics, so sharing the draw isolates the mechanism instead of
   showing two unrelated random points. They therefore land on the same spot;
   that is the finding, not a bug.

   Exp2 and Exp3 rest exactly on their fixed target. Exp1/Exp4 rest at the
   displaced landing plus the forward roll. */
const COMPARE = { active:false, rows:[] };

/* RIVAL: the Exp2 ball, flown alongside the Exp1 ball from the same release.
   Its path is settled at release exactly as the live ball's is, so the two are
   directly comparable: same pull, same flight time, different target, and a
   different roll. */
const RIVAL = { active:false, land:null, rest:null, apex:0, rollMs:0, scored:null };
/* Breadcrumb trails for the two-ball mode. Both balls leave the sling at the
   same point and only pull apart as they approach their different targets, so
   without a trail the early flight reads as one ball. */
const TRAILS = { live:[], rival:[] };
function pushTrail(arr, x, y){
  if(arr.length===0 || Math.hypot(x-arr[arr.length-1][0], y-arr[arr.length-1][1]) > 6) arr.push([x,y]);
}
function drawTrail(ctx, pts, colour){
  if(pts.length < 2) return;
  ctx.save(); ctx.globalAlpha=0.55; ctx.strokeStyle=colour; ctx.lineWidth=2;
  ctx.setLineDash([4,4]); ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for(var i=1;i<pts.length;i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke(); ctx.restore();
}

function compareOutcomes(type, sOrd, fOrd, aim, power, sampledScored){
  const T = THROW_TUNING;
  const fixedS = [1.05,0.75,0.45,0.15];
  const pick = (arr,i) => arr[Math.min(i,arr.length)-1];

  // the fixed-target builds keep the sampled bearing but replace the radius,
  // so the two paradigms are compared on the same throw rather than on two
  // unrelated directions.
  const fixedScored = (failList) => {
    if(type==='S'){ const r=pick(fixedS,sOrd), a=Math.atan2(sampledScored.y, sampledScored.x);
                    return {x:r*Math.cos(a), y:r*Math.sin(a)}; }
    return { x:(aim<0?-1:1)*pick(failList,fOrd), y:0 };
  };

  // ORIGINAL roll (Exp1 / Exp4): a displaced touchdown, then forward past it.
  const originalPath = (scored) => {
    const intendedX = aim*T.LATERAL_MAX, dist = Math.hypot(scored.x,scored.y);
    let vx, vy;
    if(type==='F'){
      const side = intendedX>=0?1:-1, share=Math.min(Math.abs(intendedX)/T.LATERAL_MAX,1);
      const base = dist*(0.4+0.45*share);
      vx = side*base; vy = (scored.y>=0?1:-1)*Math.sqrt(Math.max(0,dist*dist-vx*vx));
    } else {
      vx = scored.x*0.6 + intendedX*0.15; vy = scored.y;
    }
    const roll = T.ROLL_DIST*(0.5+0.7*power);
    return { touchdown:{x:vx,y:vy}, rest:{x:vx,y:vy+roll}, roll:roll, rollMs:T.ROLL_MS };
  };

  // VR roll (Exp2 / Exp3): touches down LANDING_OFFSET short of the target
  // along the throw line, then rolls onto it and stops.
  const vrPath = (scored) => {
    const gx = scored.x, gd = RING_D + scored.y;
    const dx = gx - 0, dd = gd - THROWER_D, len = Math.hypot(dx,dd) || 1;
    const off = Math.max(0, Math.min(LANDING_OFFSET, len-0.5));
    const tx = gx - (dx/len)*off, td = gd - (dd/len)*off;
    const rollMs = Math.round(T.ROLL_MS*Math.max(0.6, Math.min(2.6, off/T.ROLL_DIST)));
    return { touchdown:{x:tx, y:td-RING_D}, rest:{x:scored.x,y:scored.y}, roll:off, rollMs:rollMs };
  };

  const mid = fixedScored([4.0,3.5,3.0]), far = fixedScored([5.5,5.0,4.5]);
  const a = originalPath(sampledScored), b = vrPath(mid), c = vrPath(far);
  return [
    { k:'Exp1 / Exp4', colour:'#ffd9a0', scored:sampledScored, touchdown:a.touchdown, rest:a.rest, roll:a.roll, rollMs:a.rollMs },
    { k:'Exp2',        colour:'#8fd184', scored:mid,           touchdown:b.touchdown, rest:b.rest, roll:b.roll, rollMs:b.rollMs },
    { k:'Exp3',        colour:'#9fc3ff', scored:far,           touchdown:c.touchdown, rest:c.rest, roll:c.roll, rollMs:c.rollMs }
  ];
}

/* ===================== FIELD RENDER + CATAPULT THROW ===================== */
const FIELD = { w:900, h:620 };
/* ---- 3D perspective renderer (first-person lane, matches the VR image) ----
   World ground coords: x = lateral (left/right, target center line = 0),
   d = depth away from camera (larger = farther). project() maps a ground point
   to screen with perspective foreshortening. The target ring lies flat on the
   ground at RING_D; a landing's error (x lateral, y depth) places the ball on
   the ground near/in the ring. Depth (short/long) reads as near/past the ring. */
const VIEW = {
  horizon: FIELD.h*0.30,     // ground meets far wall here
  lateralScale: 95,          // px-per-world-unit near camera (converges with depth)
  camK: 6.0,                 // perspective falloff constant
  worldHalfX: 7.0,           // walls at +-7 (as in VR)
  dNear: 0.5, dFar: 26,
  wallColorL:'#b07a42', wallColorD:'#9c6a38', // wood planks
  grassL:'#4a9e3f', grassD:'#3c8a34'
};
const RING_D = 9.0;          // depth of the target ring center
const THROWER_D = 1.8;       // where the ball starts (near camera; higher = more pull room)

/* ===================== MOVING TARGET (Moving-Linear) =====================
   The ring is no longer a fixed point. ringPosAt(t) is the single source of
   truth for where its center is at time t — the renderer draws it there, and
   the coercion path places its landing relative to it.

   PLACEHOLDER VALUES. Nothing below is calibrated; pick real numbers in
   piloting. A full cycle should probably be long enough that the participant
   can time a throw but short enough that the ring has visibly moved during the
   ~2.4 s a throw takes. */
const TARGET_MOTION = {
  MODE: V.motion,        // null for the static-target variants
  PERIOD_MS: 4200,       // one full traverse / orbit
  AMPLITUDE: 3.2,        // linear: half-width of the sweep, world units lateral
                         // circular: radius of the circle the ring travels
  // "random distance": the ring's base depth is redrawn each trial rather than
  // sitting at RING_D. Range is a placeholder pending finalisation.
  RANDOM_DISTANCE: true,
  DEPTH_RANGE: [7.5, 11.0]
};

/* ---- KEEPING THE COERCED DISTANCES EXACT ----------------------------------
   The engine hands out an OFFSET from the ring centre, and that offset's length
   is the experimental quantity: 1.05/0.75/0.45/0.15 for the four successes,
   4.0/3.5/3.0 for the failures. Those must be identical to the static-target
   version, or the moving variants are not comparable with it.

   The hazard is landingToGroundAt()'s field clamp. If the ring sits near a wall
   and the target is offset further that way, ring.x + offset.x exceeds the
   drawable area and gets truncated — silently SHORTENING the distance. Measured
   before this guard: a 4.0 failure thrown to the same side as a ring at
   x = ±3.2 came to rest 3.5 from centre, a 12.5% error on the largest failure.

   So the ring's travel is bounded such that a target at the largest offset the
   engine can request still fits in every direction. MAX_TARGET_OFFSET is derived
   from the engine constants rather than hard-coded, so retuning the zones or the
   shift cannot silently reintroduce the problem. */
const MAX_TARGET_OFFSET = Math.max(
  Math.max.apply(null, SUCCESS_TARGET_DISTS),
  Math.max.apply(null, FAILURE_TARGET_DISTS)
);
const MAX_RING_X = (VIEW.worldHalfX - 0.3) - MAX_TARGET_OFFSET;
const RING_D_MIN = (THROWER_D + 0.3) + MAX_TARGET_OFFSET;
const RING_D_MAX = (VIEW.dFar - 1)   - MAX_TARGET_OFFSET;
// Amplitude is capped rather than the ring position being clamped: clamping the
// position would make the ring stall at the extremes of its sweep, which looks
// broken. Capping the amplitude keeps the motion smooth.
const RING_AMPLITUDE = Math.min(TARGET_MOTION.AMPLITUDE, MAX_RING_X);
if(TARGET_MOTION.MODE && RING_AMPLITUDE < TARGET_MOTION.AMPLITUDE){   // only meaningful for moving variants
  console.warn('[moving target] AMPLITUDE '+TARGET_MOTION.AMPLITUDE+' capped to '+
    RING_AMPLITUDE.toFixed(2)+' so a '+MAX_TARGET_OFFSET+
    '-unit coerced offset always fits inside the field. Raising it past this ' +
    'would silently shorten the largest failure distance.');
}

/* Per-trial motion state. Re-rolled at the top of every throw trial so the ring
   does not start from the same place (and, with RANDOM_DISTANCE, the same
   depth) every time. */
const RING = { t0:0, phase:0, baseD:RING_D, frozenAt:null, fixedPos:null };
function resetRingForTrial(){
  RING.t0 = performance.now();
  RING.frozenAt = null;
  RING.fixedPos = null;
  if(!TARGET_MOTION.MODE){            // static target: nothing to re-roll
    RING.phase = 0; RING.baseD = RING_D; return;
  }
  RING.phase = Math.random()*2*Math.PI;
  RING.baseD = TARGET_MOTION.RANDOM_DISTANCE
    ? uniform(TARGET_MOTION.DEPTH_RANGE[0], TARGET_MOTION.DEPTH_RANGE[1])
    : RING_D;
  // keep the whole sweep inside the band where a max-offset target still fits
  RING.baseD = Math.max(RING_D_MIN + RING_AMPLITUDE,
                Math.min(RING_D_MAX - RING_AMPLITUDE, RING.baseD));
  RING.frozenAt = null;
  RING.fixedPos = null;
}

/* Ring center at time t (ms, performance.now() clock), in ground coords. */
function ringPosAt(t){
  const M = TARGET_MOTION;
  // Static-target variants: the ring never leaves the centre line at RING_D, so
  // every ring-relative calculation downstream collapses to the original
  // fixed-target behaviour without needing a separate code path.
  if(!M.MODE) return { x:0, d:RING_D };
  // THE RING STOPS AT RELEASE. frozenAt is stamped the instant the pouch is let
  // go; from then on the ring holds that position for the rest of the trial.
  // So the ring sweeps while the participant aims — that is where the added
  // difficulty and the release-timing demand live — and the ball then flies an
  // ordinary arc to a STATIONARY target. Nothing has to be led, and the ball
  // never curves to chase the ring, which is what made the manipulation
  // conspicuous when the ring kept travelling through the flight.
  if(RING.frozenAt != null && t > RING.frozenAt) t = RING.frozenAt;
  const ph = 2*Math.PI*((t - RING.t0)/M.PERIOD_MS) + RING.phase;
  const A = RING_AMPLITUDE;        // bounded so coerced offsets never get clamped
  if(M.MODE === 'circular'){
    return { x: A*Math.cos(ph), d: RING.baseD + A*Math.sin(ph) };
  }
  return { x: A*Math.sin(ph), d: RING.baseD };
}

/* Ring-relative version of landingToGround: an engine target {x,y} is an
   offset from the ring center, so it has to be resolved against a ring
   position rather than the fixed (0, RING_D). */
function landingToGroundAt(l, ring){
  return { x: Math.max(-VIEW.worldHalfX+0.3, Math.min(VIEW.worldHalfX-0.3, ring.x + l.x)),
           d: Math.max(THROWER_D+0.3, Math.min(VIEW.dFar-1, ring.d + l.y)) };
}

function project(x, d){
  const dd = Math.max(d, 0.05);
  const scale = VIEW.camK/(dd+VIEW.camK);
  const sy = FIELD.h - (FIELD.h - VIEW.horizon)*(dd/(dd+VIEW.camK));
  const sx = FIELD.w/2 + x*VIEW.lateralScale*scale;
  return {sx, sy, scale};
}

function drawScene(ctx, now){
  const W=FIELD.w, H=FIELD.h;
  const lane=VIEW.worldHalfX, wallTopWorld=3.2; // wall height in world units
  // black void (top)
  ctx.fillStyle='#000'; ctx.fillRect(0,0,W,H);

  // ground plane as receding grass depth-bands (near = wide, far = narrow)
  const bands=30;
  for(let i=0;i<bands;i++){
    const d0=VIEW.dNear + (VIEW.dFar-VIEW.dNear)*(i/bands);
    const d1=VIEW.dNear + (VIEW.dFar-VIEW.dNear)*((i+1)/bands);
    const a=project(-lane,d0), b=project(lane,d0), c=project(lane,d1), e=project(-lane,d1);
    ctx.fillStyle = i%2 ? VIEW.grassD : VIEW.grassL;
    ctx.beginPath(); ctx.moveTo(a.sx,a.sy); ctx.lineTo(b.sx,b.sy); ctx.lineTo(c.sx,c.sy); ctx.lineTo(e.sx,e.sy); ctx.closePath(); ctx.fill();
  }
  // lengthwise mowing stripes (subtle lighter columns)
  const cols=6;
  for(let cI=0;cI<cols;cI++){
    if(cI%2) continue;
    const xL=-lane + (2*lane)*(cI/cols), xR=-lane + (2*lane)*((cI+1)/cols);
    const n0=project(xL,VIEW.dNear), n1=project(xR,VIEW.dNear);
    const f0=project(xL,VIEW.dFar), f1=project(xR,VIEW.dFar);
    ctx.fillStyle='rgba(255,255,255,0.05)';
    ctx.beginPath(); ctx.moveTo(n0.sx,n0.sy); ctx.lineTo(n1.sx,n1.sy); ctx.lineTo(f1.sx,f1.sy); ctx.lineTo(f0.sx,f0.sy); ctx.closePath(); ctx.fill();
  }

  // side walls: quads rising from the ground edge to wall-top, near->far
  function sideWall(sign, color){
    const nb=project(sign*lane,VIEW.dNear), fb=project(sign*lane,VIEW.dFar);
    const nTop = nb.sy - wallTopWorld*VIEW.lateralScale*nb.scale;
    const fTop = fb.sy - wallTopWorld*VIEW.lateralScale*fb.scale;
    ctx.fillStyle=color;
    ctx.beginPath(); ctx.moveTo(nb.sx,nb.sy); ctx.lineTo(fb.sx,fb.sy);
    ctx.lineTo(fb.sx,fTop); ctx.lineTo(nb.sx,nTop); ctx.closePath(); ctx.fill();
    // plank seams (vertical-ish, receding)
    ctx.strokeStyle='rgba(0,0,0,0.13)'; ctx.lineWidth=1;
    for(let k=1;k<6;k++){ const t=k/6;
      const bx=nb.sx+(fb.sx-nb.sx)*t, by=nb.sy+(fb.sy-nb.sy)*t;
      const ty=nTop+(fTop-nTop)*t;
      ctx.beginPath(); ctx.moveTo(bx,by); ctx.lineTo(bx,ty); ctx.stroke(); }
  }
  sideWall(-1, VIEW.wallColorL);
  sideWall(1, VIEW.wallColorD);

  // far (back) wall: spans the lane at dFar, sitting on the ground
  const fL=project(-lane,VIEW.dFar), fR=project(lane,VIEW.dFar);
  const backTop = fL.sy - wallTopWorld*VIEW.lateralScale*fL.scale;
  ctx.fillStyle=VIEW.wallColorD;
  ctx.beginPath(); ctx.moveTo(fL.sx,fL.sy); ctx.lineTo(fR.sx,fR.sy);
  ctx.lineTo(fR.sx,backTop); ctx.lineTo(fL.sx,backTop); ctx.closePath(); ctx.fill();
  ctx.strokeStyle='rgba(0,0,0,0.13)'; ctx.lineWidth=1;
  for(let k=1;k<5;k++){ const x=fL.sx+(fR.sx-fL.sx)*(k/5);
    ctx.beginPath(); ctx.moveTo(x,fL.sy); ctx.lineTo(x,backTop); ctx.stroke(); }

  // center line (solid white), thrower -> far wall
  const cl0=project(0,VIEW.dNear), cl1=project(0,VIEW.dFar);
  ctx.strokeStyle='#fff'; ctx.lineWidth=Math.max(2, 5*cl0.scale);
  ctx.beginPath(); ctx.moveTo(cl0.sx,cl0.sy); ctx.lineTo(cl1.sx,cl1.sy); ctx.stroke();

  // target ring, flat on the ground, at this instant's ring centre. Radius and
  // dashed/solid come from the active variant.
  const _ring = ringPosAt(now==null ? performance.now() : now);
  drawGroundRing(ctx, _ring.x, _ring.d, V.ringRadius, V.ringDashed);
}

/* Void scene for PRACTICE throws: empty neutral space, no field/walls/target.
   The ball flies off into the distance and disappears. */
function drawVoid(ctx){
  const W=FIELD.w, H=FIELD.h;
  // soft vertical gradient (light space), so it reads as "nowhere" not the field
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#dfe6ea'); g.addColorStop(1,'#c2ccd2');
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  // faint ground shadow under the thrower so the catapult sits on something
  const base=project(0,THROWER_D);
  ctx.fillStyle='rgba(0,0,0,0.06)';
  ctx.beginPath(); ctx.ellipse(base.sx, base.sy+22, 60, 14, 0,0,2*Math.PI); ctx.fill();
}

/* draw an ellipse on the ground plane by projecting points around a world circle */
function drawGroundRing(ctx, cx, cd, r, dashed){
  ctx.strokeStyle='#fff'; ctx.lineWidth=2.5; if(dashed) ctx.setLineDash([8,7]);
  ctx.beginPath();
  for(let a=0;a<=Math.PI*2+0.01;a+=Math.PI/40){
    const wx=cx+Math.cos(a)*r, wd=cd+Math.sin(a)*r;
    const p=project(wx,wd);
    a===0?ctx.moveTo(p.sx,p.sy):ctx.lineTo(p.sx,p.sy);
  }
  ctx.stroke(); ctx.setLineDash([]);
}

/* ball drawn at ground position (x lateral, d depth) with perspective size */
function drawBall3D(ctx, x, d, airH){
  const p=project(x,d);
  const r=Math.max(4, 26*p.scale);
  const lift=(airH||0)*p.scale*140; // arc height lifts ball on screen
  const cy=p.sy - r*0.4 - lift;
  // soft shadow on ground
  ctx.fillStyle='rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(p.sx, p.sy, r*0.9, r*0.4, 0,0,2*Math.PI); ctx.fill();
  // red ball with a light seam like the VR ball
  ctx.beginPath(); ctx.arc(p.sx, cy, r, 0,2*Math.PI);
  ctx.fillStyle = TV.ball==='old' ? '#e12d28' : ballGradient(ctx, p.sx, cy, r); ctx.fill();
  ctx.strokeStyle='#8e1b18'; ctx.lineWidth=Math.max(1,2*p.scale); ctx.stroke();
  if(TV.ball==='old'){   // TEST BUILD: Exp1-3 look - white seam on the ball in flight
    ctx.strokeStyle='rgba(255,255,255,0.5)'; ctx.lineWidth=Math.max(1,1.5*p.scale);
    ctx.beginPath(); ctx.ellipse(p.sx, cy, r*0.55, r, 0,0,2*Math.PI); ctx.stroke();
  }
  // (the white "seam" ellipse that used to be drawn here is gone: the ball in
  //  the sling never had one, so it appeared at launch and looked like the ball
  //  changing. One appearance throughout.)
}

/* convert an engine/real landing {x,y} into ground coords for rendering.
   x = lateral (unchanged). y = depth error: +y overshoot (past ring, larger d),
   -y undershoot (short, smaller d). Ring sits at RING_D. */
function landingToGround(l){
  return _l2g_clamped(l);
}
// unclamped version: exact ground position, no field bounds (used for practice void)
function landingToGroundRaw(l){
  return { x: l.x, d: Math.max(THROWER_D+0.3, RING_D + l.y) };
}
function _l2g_clamped(l){
  const gx = l.x;
  const gd = RING_D + l.y;          // +y => beyond ring; -y => short of ring
  // Only clamp to keep it drawable on the field; allow big over/undershoots and
  // wide misses so there is no obvious invisible "wall".
  return { x: Math.max(-VIEW.worldHalfX+0.3, Math.min(VIEW.worldHalfX-0.3, gx)),
           d: Math.max(THROWER_D+0.3, Math.min(VIEW.dFar-1, gd)) };
}

// approx-normal noise via summed uniforms, mean 0, ~unit-ish scale
function noise(){ return (uniform(-1,1)+uniform(-1,1)+uniform(-1,1))/1.5; }

/* UNUSED — kept for reference only. This was intended as release imprecision on
   every throw, but it was never actually called (verified 2026-10-13); U throws
   get their imprecision from SKILL_NOISE inside realLandingFromControl instead.
   Do NOT wire it into the coerced S/F path: as of CHANGE 2 those targets are
   deterministic by design, and jittering them would reintroduce exactly the
   between-participant variance that change was made to remove. */
function applyReleaseNoise(landing){
  const T=THROW_TUNING;
  return { x: landing.x + noise()*T.RELEASE_NOISE,
           y: landing.y + noise()*T.RELEASE_NOISE };
}

/* Compute the REAL (unmanipulated) landing from the participant's control.
     power  in [0,1]  (pull length / MAX_PULL_PX, clamped)
     aim    in [-AIM_MAX, AIM_MAX]  (sideways pull + base sway at release; 0 = straight)
   Returns {x, y} in world units, errors relative to target center.
   depth error: power below PERFECT_PULL = short (undershoot),
                power above = long (overshoot). */
function realLandingFromControl(power, aim){
  const T = THROW_TUNING;
  const depthErr   = (power - T.PERFECT_PULL)*T.DEPTH_PER_POWER + noise()*T.SKILL_NOISE;
  const lateralErr = aim*T.LATERAL_MAX + noise()*T.SKILL_NOISE;
  return { x: lateralErr, y: depthErr };
}

/* runThrow(ctx, opts)
   opts.getOutcome(aim, power) -> {x,y}   // decides landing at release
   opts.onDone(result)
   Angry-Birds slingshot: press on/near the ball, DRAG BACK (down/opposite the
   throw), release to launch. Pull length -> power; sideways pull -> aim. The
   catapult BASE SWAYS while aiming, and the sway at release is added to aim, so
   the effective direction drifts and the player must time the release.
   Faithful order: release -> read pull (power) + aim (pull + sway) -> outcome. */
function runThrow(ctx, opts){
  const sub=document.getElementById('bt-sub');
  const T=THROW_TUNING;
  let raf=null, phase='ready', t0=0, flyStart=0, rollStart=0;
  let dragging=false, dragDX=0, dragDY=0;         // drag delta from anchor (px)
  let swayNow=0;
  // The catapult holds perfectly still until the participant starts pulling the
  // ball back; wobble begins at that moment. swayStart is stamped in startDrag.
  // swayPhase/prongPhase (radians) and the +-1 signs are re-randomized on every
  // throw at that moment too, so the wobble doesn't always start moving the same
  // way — it can begin leaning either direction, at any point in its cycle.
  let swayStart=null;
  let swayPhase=0, prongPhase0=0, swaySign=1, prongSign=1;
  let scoredLanding=null, visualLanding=null, resultAim=0, resultPower=0, resultHoldMs=null;
  // trajectory (computed once at release, so flight is a single smooth curve)
  let flightStart=null, landPoint=null, finalPoint=null, apexH=0, finalWorld=null;
  // roll duration for THIS throw. Scaled with the roll distance on coerced
  // trials (whose roll is the VR LANDING_OFFSET, much longer than ROLL_DIST) so
  // the ball's apparent roll SPEED stays the same as before.
  let rollMs=T.ROLL_MS;
  // first-touch point reported back to the caller, in target space {x, y}.
  // On coerced trials this is genuinely short of the target (VR's LANDING
  // POINT); on real throws it is just where the ball came down.
  let landingReport=null;
  // GHOST (debug): the counterfactual real throw. realLanding is recorded on
  // every trial; ghostLand/ghostFinal/ghostApex are only populated when the
  // ghost is actually being drawn (coerced trials with GHOST on), since on a
  // real throw the ghost would sit exactly under the live ball.
  let realLanding=null, ghostLand=null, ghostFinal=null, ghostApex=0, ghostOn=false;
  let releaseScreen=null, lastCat=null, dragOrigin=null, holdStart=null;   // ball screen pos at release; last fork pos; drag origin; pull start time
  const anchor=project(0,THROWER_D);              // ball rest position (screen px)

  function baseSway(now){
    if(swayStart===null) return 0;                 // still until the pull begins
    return swaySign*Math.sin(((now-swayStart)%T.SWAY_MS)/T.SWAY_MS*2*Math.PI + swayPhase);
  }

  // clamped pull vector (never exceeds MAX_PULL_PX), so the ball never leaves the frame
  function clampedPull(){
    const len=Math.sqrt(dragDX*dragDX+dragDY*dragDY);
    if(len<=T.MAX_PULL_PX) return {dx:dragDX, dy:dragDY, len};
    const s=T.MAX_PULL_PX/len;
    return {dx:dragDX*s, dy:dragDY*s, len:T.MAX_PULL_PX};
  }

  // Draw the slingshot FRAME (fixed part): a handle rising from the ground that
  // splits into two prongs forming a V opening toward the field. The whole frame
  // rocks with the sway. Returns the two prong TIPS (where the bands anchor) and
  // the rest position of the pouch (between the prongs).
  function drawCatapult(ctx, swayShift){
    const cxp=anchor.sx, groundY=anchor.sy+24;
    const handleTilt=swayShift*T.SWAY_VISUAL;  // BOTTOM: handle rocks (drives aim too)
    // TOP: prongs flex at the joint on their OWN oscillator (different period/phase),
    // so the top and bottom lean independently — a floppy, whipping wobble. Held
    // still until the participant starts pulling back (swayStart set in startDrag).
    const prongPhase = swayStart===null ? 0
      : prongSign*Math.sin(((performance.now()-swayStart)%T.PRONG_MS)/T.PRONG_MS*2*Math.PI + prongPhase0);
    const prongTilt=handleTilt + prongPhase*T.PRONG_VISUAL;  // relative to the handle
    const handleH=40;                          // handle from ground to the split
    // split/joint point (end of the handle) — governed by the handle tilt
    const sxp = cxp + Math.sin(handleTilt)*handleH;
    const syp = groundY - Math.cos(handleTilt)*handleH;
    // handle
    ctx.strokeStyle='#4a3115'; ctx.lineWidth=11; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(cxp, groundY); ctx.lineTo(sxp, syp); ctx.stroke();
    // two prongs forming a V, hinged at the joint, using the PRONG tilt
    const prongLen=40, spread=0.5;             // spread = half-angle of the V (radians)
    const laTip={ x: sxp + Math.sin(prongTilt-spread)*prongLen, y: syp - Math.cos(prongTilt-spread)*prongLen };
    const raTip={ x: sxp + Math.sin(prongTilt+spread)*prongLen, y: syp - Math.cos(prongTilt+spread)*prongLen };
    ctx.strokeStyle='#5a3a1a'; ctx.lineWidth=9; ctx.lineCap='round';
    ctx.beginPath();
    ctx.moveTo(sxp,syp); ctx.lineTo(laTip.x,laTip.y);
    ctx.moveTo(sxp,syp); ctx.lineTo(raTip.x,raTip.y); ctx.stroke();
    // prong tips (little caps)
    ctx.fillStyle='#5a3a1a';
    ctx.beginPath(); ctx.arc(laTip.x,laTip.y,5,0,2*Math.PI); ctx.fill();
    ctx.beginPath(); ctx.arc(raTip.x,raTip.y,5,0,2*Math.PI); ctx.fill();
    // base feet
    ctx.strokeStyle='#3a2a1a'; ctx.lineWidth=6;
    ctx.beginPath(); ctx.moveTo(cxp-16,groundY+6); ctx.lineTo(cxp+16,groundY+6); ctx.stroke();
    // pouch rest position: midpoint between the prong tips (ball sits here at rest)
    const pouchRest={ x:(laTip.x+raTip.x)/2, y:(laTip.y+raTip.y)/2 };
    return { forkL:laTip, forkR:raTip, cx:pouchRest.x, cy:pouchRest.y, split:{x:sxp,y:syp} };
  }

  // Draw the pouch cradling the ball at screen position (bx,by), with the ball
  // radius r. The pouch is a small curved cradle under/around the ball.
  function drawPouch(ctx, bx, by, r){
    ctx.strokeStyle='#6b4a26'; ctx.lineWidth=3; ctx.lineCap='round';
    ctx.beginPath(); ctx.arc(bx, by, r+2, 0.15*Math.PI, 0.85*Math.PI, false); ctx.stroke();
  }

  function loop(now){
    ctx.clearRect(0,0,FIELD.w,FIELD.h);
    if(opts.voidMode){ drawVoid(ctx); } else { drawScene(ctx, now); }
    swayNow = baseSway(now);

    if(phase==='aiming'){
      const cat=drawCatapult(ctx, swayNow);
      lastCat=cat;
      if(dragging){
        const pull=clampedPull();
        const bx=cat.cx+pull.dx, by=Math.min(cat.cy+pull.dy, FIELD.h-24);
        // elastic bands from each prong tip to the pouch — they visibly stretch
        // taut as you pull the pouch back. Width thins slightly as they stretch.
        const stretch=Math.min(pull.len/T.MAX_PULL_PX,1);
        ctx.strokeStyle='#8a5a2c'; ctx.lineWidth=Math.max(2.5, 5-stretch*2); ctx.lineCap='round';
        ctx.beginPath();
        ctx.moveTo(cat.forkL.x,cat.forkL.y); ctx.lineTo(bx-6,by);
        ctx.moveTo(cat.forkR.x,cat.forkR.y); ctx.lineTo(bx+6,by); ctx.stroke();
        // pouch cradling the ball, then the ball on top
        drawPouch(ctx, bx, by, 15);
        ctx.beginPath(); ctx.arc(bx,by,15,0,2*Math.PI);
        ctx.fillStyle=ballGradient(ctx,bx,by,15); ctx.fill();
        ctx.strokeStyle='#8e1b18'; ctx.lineWidth=2; ctx.stroke();
        sub.textContent='Drag back to aim and power up — release to launch.';
      } else {
        // ball resting in the pouch between the prongs, bands slack
        ctx.strokeStyle='#8a5a2c'; ctx.lineWidth=5; ctx.lineCap='round';
        ctx.beginPath();
        ctx.moveTo(cat.forkL.x,cat.forkL.y); ctx.lineTo(cat.cx-6,cat.cy);
        ctx.moveTo(cat.forkR.x,cat.forkR.y); ctx.lineTo(cat.cx+6,cat.cy); ctx.stroke();
        drawPouch(ctx, cat.cx, cat.cy, 15);
        drawBallScreen(cat.cx, cat.cy, 15);
        sub.textContent='Press on the ball and drag back to launch.';
      }
    } else if(phase==='fly'){
      if(opts.voidMode){ drawVoid(ctx); drawCatapult(ctx, swayNow); }
      else drawCatapult(ctx, swayNow);
      const p=Math.min((now-flyStart)/T.FLIGHT_MS,1);
      const travel=1-Math.pow(1-p,1.7);
      const cx=flightStart.x+(landPoint.x-flightStart.x)*travel;
      const cd=flightStart.d+(landPoint.d-flightStart.d)*travel;
      const airH=apexH*(4*p*(1-p));
      // projected screen position on the trajectory
      const pr=project(cx,cd);
      const r=Math.max(4,26*pr.scale);
      let sx=pr.sx, sy=pr.sy - r*0.4 - airH*pr.scale*140;
      // blend from the actual release (sling) screen point onto the trajectory over
      // the first part of flight, so launch is continuous (no teleport to the fork).
      // VERTICAL ONLY: the trajectory's lateral origin now matches the release
      // position (flightStart.x), so sx needs no blend — blending it caused the
      // sideways "wall"/snap on hard left/right pulls. We still ease sy from the
      // pulled-down sling height onto the arc so the launch reads continuously.
      if(releaseScreen && p<0.18){
        const b=p/0.18;                 // 0..1
        sy = releaseScreen.y + (sy-releaseScreen.y)*b;
      }
      const alpha = (opts.voidMode && p>0.35) ? Math.max(0,1-(p-0.35)/0.3) : 1;
      drawGhost(now);                       // debug ghost under the live ball
      if(RIVAL.active) pushTrail(TRAILS.live, sx, sy);
      drawRival(ctx, now);                  // TEST BUILD: the Exp2 ball, in flight too
      drawBallAtScreen(sx, sy, r, alpha);
      if(p>=1){
        if(opts.voidMode){ phase='done'; cleanup();
          opts.onDone({landing:scoredLanding, dist:euclideanFromCenter(scoredLanding),
                       aim:resultAim, power:resultPower, holdMs:resultHoldMs, real:realLanding,
                       landingPoint:visualLanding, finalPoint:visualLanding});
          return;
        }
        phase='roll'; rollStart=now;
      }
    } else if(phase==='roll'){
      drawCatapult(ctx, swayNow);
      const p=Math.min((now-rollStart)/rollMs,1);
      const ease=1-Math.pow(1-p,2);           // decelerating roll
      const cx=landPoint.x+(finalPoint.x-landPoint.x)*ease;
      const cd=landPoint.d+(finalPoint.d-landPoint.d)*ease;
      drawGhost(now);                         // debug ghost under the live ball
      drawBall3D(ctx, cx, cd, 0);             // on the ground, no arc height
      drawCompareOverlay(ctx);                // TEST BUILD: four-experiment overlay
      if(RIVAL.active){ var _lp=project(cx,cd), _lr=Math.max(4,26*_lp.scale);
        pushTrail(TRAILS.live, _lp.sx, _lp.sy-_lr*0.4); }
      drawRival(ctx, now);                    // TEST BUILD: the Exp2 ball
      if(p>=1 && labelBalls(ctx) && rivalDone(now)){ phase='done'; cleanup();
        opts.onDone({landing:scoredLanding, dist:euclideanFromCenter(scoredLanding),
                     aim:resultAim, power:resultPower, holdMs:resultHoldMs, real:realLanding,
                     landingPoint:(landingReport||visualLanding), finalPoint:finalWorld});
        return; }
    }
    raf=requestAnimationFrame(loop);
  }

  /* GHOST BALL (debug). Runs the plain U flight-and-roll model on its own clock
     and draws a translucent outline ball along it, so you can watch where the
     throw would really have gone while the live ball is being coerced elsewhere.
     Also prints both distances-from-center in the corner. Never shown to
     participants (gated by opts.showGhost, which comes from ?ghost=1). */
  function drawGhost(now){
    if(!ghostOn || !ghostLand) return;
    const t = now - flyStart;
    let gx, gd, gh;
    if(t < T.FLIGHT_MS){
      const p = t/T.FLIGHT_MS, travel = 1-Math.pow(1-p,1.7);
      gx = flightStart.x + (ghostLand.x-flightStart.x)*travel;
      gd = flightStart.d + (ghostLand.d-flightStart.d)*travel;
      gh = ghostApex*(4*p*(1-p));
    } else if(t < T.FLIGHT_MS + T.ROLL_MS){
      const p = (t-T.FLIGHT_MS)/T.ROLL_MS, ease = 1-Math.pow(1-p,2);
      gx = ghostLand.x + (ghostFinal.x-ghostLand.x)*ease;
      gd = ghostLand.d + (ghostFinal.d-ghostLand.d)*ease;
      gh = 0;
    } else { gx = ghostFinal.x; gd = ghostFinal.d; gh = 0; }

    const pr = project(gx, gd);
    const r = Math.max(4, 26*pr.scale);
    let sy = pr.sy - r*0.4 - gh*pr.scale*140;
    // Same launch blend as the live ball. The arc's own start sits at the fork
    // height, which is a position the ball was never at — it was pulled DOWN and
    // back in the sling. The live ball eases from its true release point onto the
    // arc over the first 18% of flight; without the same easing the ghost would
    // begin ~100 px too high and visibly separate from the ball on a U trial,
    // where the two are by definition the same throw. Lateral needs no blend:
    // flightStart.x already is the real release x (measured separation 0.00 px).
    if(releaseScreen && t < T.FLIGHT_MS*0.18){
      const b = (t/T.FLIGHT_MS)/0.18;              // 0..1 across the blend window
      sy = releaseScreen.y + (sy - releaseScreen.y)*b;
    }
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.beginPath(); ctx.arc(pr.sx, sy, r, 0, 2*Math.PI);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
    ctx.setLineDash([5,4]); ctx.lineWidth = 2; ctx.strokeStyle = '#eaf6ff'; ctx.stroke();
    ctx.restore();

    // marker where the ghost will come to rest
    const gf = project(ghostFinal.x, ghostFinal.d);
    ctx.save();
    ctx.globalAlpha = 0.5; ctx.setLineDash([4,4]);
    ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(gf.sx, gf.sy, 16*gf.scale, 7*gf.scale, 0, 0, 2*Math.PI); ctx.stroke();
    ctx.restore();

    // debug readout
    const realD = realLanding ? Math.hypot(realLanding.x, realLanding.y) : 0;
    const shownD = scoredLanding ? Math.hypot(scoredLanding.x, scoredLanding.y) : 0;
    ctx.save();
    ctx.font = '600 14px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(10, 10, 268, 70);
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText('GHOST (debug) — not shown to participants', 18, 30);
    ctx.fillText('real (ghost):  ' + realD.toFixed(2), 18, 50);
    ctx.fillText('shown (' + (opts.ghostLabel||'?') + '):     ' + shownD.toFixed(2), 18, 68);
    if(!opts.rollToTarget){                     // unmanipulated: ground truth
      ctx.fillStyle = '#9fe08f';
      ctx.fillText('UNMANIPULATED — ghost should overlap', 18, 88);
    }
    ctx.restore();

    // ---- lateral vs depth components, top right ----
    const _f = v => (v>=0?'+':'') + v.toFixed(2);
    const _s = scoredLanding || {x:0, y:0};
    const _r = realLanding   || {x:0, y:0};
    const RW = 262, RX = FIELD.w - 10 - RW;
    ctx.save();
    ctx.font = '600 13px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(RX, 10, RW, 92);
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText('         LATERAL    DEPTH', RX + 10, 30);
    ctx.fillText('shown  ' + _f(_s.x).padStart(8) + '  ' + _f(_s.y).padStart(8), RX + 10, 52);
    ctx.fillText('real   ' + _f(_r.x).padStart(8) + '  ' + _f(_r.y).padStart(8), RX + 10, 70);
    ctx.fillStyle = '#9fc39a';
    ctx.fillText('+x right   +y past ring centre', RX + 10, 90);
    ctx.restore();
  }

  function rivalPos(now){

    if(!RIVAL.active) return null;

    const t = now - flyStart, T = THROW_TUNING;

    if(t < T.FLIGHT_MS){

      const q=t/T.FLIGHT_MS, travel=1-Math.pow(1-q,1.7);

      return { x:flightStart.x+(RIVAL.land.x-flightStart.x)*travel,

               d:flightStart.d+(RIVAL.land.d-flightStart.d)*travel,

               h:RIVAL.apex*(4*q*(1-q)) };

    }

    const q=Math.min((t-T.FLIGHT_MS)/RIVAL.rollMs,1), ease=1-Math.pow(1-q,2);

    return { x:RIVAL.land.x+(RIVAL.rest.x-RIVAL.land.x)*ease,

             d:RIVAL.land.d+(RIVAL.rest.d-RIVAL.land.d)*ease, h:0 };

  }

  function rivalDone(now){

    if(!RIVAL.active) return true;

    return (now - flyStart) >= THROW_TUNING.FLIGHT_MS + RIVAL.rollMs;

  }

  function drawRival(ctx, now){
    var _t0 = true;

    const q = rivalPos(now); if(!q) return;

    const pr = project(q.x, q.d), r = Math.max(4, 26*pr.scale);

    let sy = pr.sy - r*0.4 - q.h*pr.scale*140;

    if(releaseScreen && (now-flyStart) < THROW_TUNING.FLIGHT_MS*0.18){

      const b=((now-flyStart)/THROW_TUNING.FLIGHT_MS)/0.18;

      sy = releaseScreen.y + (sy-releaseScreen.y)*b;

    }

    ctx.save();

    ctx.beginPath(); ctx.arc(pr.sx, sy, r, 0, 2*Math.PI);

    const g=ctx.createRadialGradient(pr.sx-r*0.27, sy-r*0.27, r*0.13, pr.sx, sy, r);

    g.addColorStop(0,'#9fd8ff'); g.addColorStop(1,'#2a6ea8');

    ctx.fillStyle=g; ctx.fill();

    ctx.strokeStyle='#1d4e78'; ctx.lineWidth=2; ctx.stroke();

    ctx.restore();
    pushTrail(TRAILS.rival, pr.sx, sy);
    drawTrail(ctx, TRAILS.rival, '#9fd8ff');
    drawTrail(ctx, TRAILS.live,  '#ffd9a0');

  }

  function labelBalls(ctx){

    if(!RIVAL.active) return true;

    const a = project(finalPoint.x, finalPoint.d), b = project(RIVAL.rest.x, RIVAL.rest.d);

    ctx.save();

    ctx.font='600 13px ui-monospace, Menlo, Consolas, monospace'; ctx.textAlign='center';

    ctx.fillStyle='#ffd9a0'; ctx.fillText('Exp1', a.sx, a.sy-22);

    ctx.fillStyle='#9fd8ff'; ctx.fillText('Exp2', b.sx, b.sy-22);

    ctx.textAlign='left';

    ctx.fillStyle='rgba(0,0,0,0.62)'; ctx.fillRect(10,10,348,66);

    ctx.fillStyle='#ffd9a0';

    ctx.fillText('Exp1  sampled, rolls PAST  -> rests '+Math.hypot(finalWorld.x,finalWorld.y).toFixed(2), 18, 32);

    ctx.fillStyle='#9fd8ff';

    ctx.fillText('Exp2  fixed, rolls ONTO it -> rests '+Math.hypot(RIVAL.scored.x,RIVAL.scored.y).toFixed(2), 18, 52);

    ctx.fillStyle='#9fc39a';

    ctx.fillText('same pull, same flight time', 18, 70);

    ctx.restore();

    return true;

  }


  // draw the ball at an explicit screen position (used during flight, with the
  // launch blend) — same look as drawBall3D but without re-projecting.
  function drawBallAtScreen(sx, sy, r, alpha){
    ctx.globalAlpha = alpha==null?1:alpha;
    // shadow roughly under it
    ctx.fillStyle='rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(sx, sy+r*0.9, r*0.9, r*0.4, 0,0,2*Math.PI); ctx.fill();
    ctx.beginPath(); ctx.arc(sx, sy, r, 0,2*Math.PI);
    ctx.fillStyle = TV.ball==='old' ? '#e12d28' : ballGradient(ctx, sx, sy, r); ctx.fill();
    ctx.strokeStyle='#8e1b18'; ctx.lineWidth=2; ctx.stroke();
    if(TV.ball==='old'){   // TEST BUILD: Exp1-3 seam
      ctx.strokeStyle='rgba(255,255,255,0.5)'; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.ellipse(sx, sy, r*0.55, r, 0,0,2*Math.PI); ctx.stroke();
    }
    // (no seam ellipse — see drawBall3D)
    ctx.globalAlpha=1;
  }

  // simple flat screen-space ball (used at rest / in the sling)
  function drawBallScreen(x,y,r){
    ctx.beginPath(); ctx.arc(x,y,r,0,2*Math.PI);
    ctx.fillStyle=ballGradient(ctx,x,y,r); ctx.fill();
    ctx.strokeStyle='#8e1b18'; ctx.lineWidth=2; ctx.stroke();
  }

  // pull length (px) -> power fraction; pull is "back", so power ~ how far dragged
  function currentPower(){
    const len=Math.min(Math.sqrt(dragDX*dragDX+dragDY*dragDY), T.MAX_PULL_PX);
    return len / T.MAX_PULL_PX;                       // 0..1
  }
  // aim = sideways launch direction. Slingshot: pulling the ball LEFT launches it
  // RIGHT, so launch aim is opposite the horizontal drag. The catapult wobble at
  // the MOMENT OF RELEASE perturbs the aim (big wobble = harder to aim straight).
  function currentAim(){
    const lateralPull = -dragDX / T.MAX_PULL_PX;      // drag left (dragDX<0) => aim right (+)
    let aim = Math.max(-1.4, Math.min(1.4, lateralPull)) * T.AIM_MAX/1.4;
    aim += swayNow * T.SWAY_AIM;                       // wobble-at-release drift
    return Math.max(-T.AIM_MAX, Math.min(T.AIM_MAX, aim));
  }

  function startDrag(px,py){
    if(phase!=='aiming') return;
    // start if the press is near the resting ball (which sits in the pouch, up in
    // the prongs) — use the last drawn pouch position, fall back to anchor.
    const rest = lastCat ? {x:lastCat.cx, y:lastCat.cy} : {x:anchor.sx, y:anchor.sy};
    const d=Math.sqrt((px-rest.x)**2+(py-rest.y)**2);
    if(d>110) return;
    dragOrigin={x:rest.x, y:rest.y};        // fixed origin for this drag (no sway jitter)
    dragging=true; dragDX=px-dragOrigin.x; dragDY=py-dragOrigin.y;
    holdStart=performance.now();            // start of this hold, for hold-duration logging
    if(swayStart===null){
      swayStart=performance.now();   // begin wobble on first pull
      // randomize phase/direction each throw so the wobble doesn't always start
      // the same way (e.g. always leaning right first)
      swayPhase=Math.random()*2*Math.PI;
      prongPhase0=Math.random()*2*Math.PI;
      swaySign=Math.random()<0.5 ? -1 : 1;
      prongSign=Math.random()<0.5 ? -1 : 1;
    }
  }
  function moveDrag(px,py){ if(!dragging||!dragOrigin) return;
    dragDX=px-dragOrigin.x; dragDY=py-dragOrigin.y;
    // only allow pulling BACK (downward on screen) and sideways; ignore forward push
    if(dragDY<0) dragDY=0; }
  function endDrag(){
    if(!dragging) return; dragging=false;
    if(currentPower()<0.06){ return; }   // trivial pull: ignore, let them try again
    resultAim=currentAim(); resultPower=currentPower();
    resultHoldMs = holdStart!=null ? Math.round(performance.now()-holdStart) : null;
    const out=opts.getOutcome(resultAim, resultPower);  // {scored, visual, real}
    scoredLanding=out.scored; visualLanding=out.visual; realLanding=out.real||null;
    // capture the ball's ACTUAL screen position in the sling at release, so the
    // flight starts exactly there (no teleport/jump to the fork center).
    const cat=lastCat || {cx:anchor.sx, cy:anchor.sy};
    const pull=clampedPull();
    releaseScreen={ x:cat.cx+pull.dx, y:Math.min(cat.cy+pull.dy, FIELD.h-24) };
    // Compute the WHOLE trajectory now, once, so the flight is one smooth curve
    // (no mid-flight correction/jump). Fly from the fork to the landing, then roll.
    // Start the curve at the ball's ACTUAL lateral release position (not screen
    // center). Previously flightStart.x was hardcoded to 0, so on a hard sideways
    // pull the launch-blend had to yank the ball from the sling back to a
    // center-origin curve — that lateral snap is the "wall". Invert project()'s
    // lateral term at the thrower depth to recover the release world-x.
    const _relScale = VIEW.camK/(THROWER_D+VIEW.camK);
    const _relWorldX = releaseScreen ? (releaseScreen.x - FIELD.w/2)/(VIEW.lateralScale*_relScale) : 0;
    flightStart={ x:_relWorldX, d:THROWER_D };
    if(opts.voidMode){
      // PRACTICE = identical to an unmanipulated (U) throw: real skill decides the
      // landing (visualLanding already came from realLandingFromControl). Use the
      // UNCLAMPED ground position so a hard sideways throw flies straight off — no
      // field bounds, no "wall". Then it keeps going and fades out.
      const g=landingToGroundRaw(visualLanding);
      landPoint={ x:g.x, d:g.d };
      apexH=1.1 + resultPower*1.6;                       // same arc as U
      // fly a bit past the landing so it sails off into the void
      finalWorld={ x:visualLanding.x*1.6, y:visualLanding.y + 6 };
      finalPoint=landingToGroundRaw(finalWorld);
    } else if(opts.rollToTarget){
      // CHANGE 1 — VR-faithful coerced trial. The ball comes to REST exactly on
      // the coerced target (visualLanding === scoredLanding here), having first
      // touched down LANDING_OFFSET short of it along the throw line and rolled
      // the rest of the way. This is the web analogue of VR's
      // generate_landing_and_target_points() + guide_ball_to_target(): what the
      // participant sees is what gets logged.
      // MOVING TARGET: the ring stops HERE, at release. One static ring position
      // then serves the whole flight, so the engine's offset resolves against it
      // directly — no prediction, no leading, and the ball flies a normal arc.
      RING.frozenAt=performance.now();
      const ringFixed=ringPosAt(RING.frozenAt);
      RING.fixedPos={ x:ringFixed.x, d:ringFixed.d };
      rollMs=Math.round(T.ROLL_MS*Math.max(0.6, Math.min(2.6, LANDING_OFFSET/T.ROLL_DIST)));
      finalWorld={ x:visualLanding.x, y:visualLanding.y };
      finalPoint=landingToGroundAt(finalWorld, ringFixed);
      // back off along the line from the release point to the target
      const dx=finalPoint.x-flightStart.x, dd=finalPoint.d-flightStart.d;
      const len=Math.hypot(dx,dd)||1;
      // never back off so far that the ball lands behind the thrower
      const off=Math.max(0, Math.min(LANDING_OFFSET, len-0.5));
      landPoint={ x:finalPoint.x-(dx/len)*off,
                  d:Math.max(THROWER_D+0.3, finalPoint.d-(dd/len)*off) };
      // report the first-touch point RING-RELATIVE, so the exported LANDING
      // POINT still means "offset from target center" as it does in VR.
      landingReport={ x:landPoint.x-ringFixed.x, y:landPoint.d-ringFixed.d };
      apexH=1.1 + resultPower*1.6;                       // arc height by power
    } else {
      // real (U) throw: lands where skill put it, then rolls a little further on.
      // Ring stops at release here too, so their error is measured against the
      // same static ring they were aiming at when they let go.
      RING.frozenAt=performance.now();
      const ringFixedU=ringPosAt(RING.frozenAt);
      RING.fixedPos={ x:ringFixedU.x, d:ringFixedU.d };
      rollMs=T.ROLL_MS;
      landPoint=landingToGroundAt(visualLanding, ringFixedU);
      apexH=1.1 + resultPower*1.6;                       // arc height by power
      // roll: continue forward (away from thrower) a bit, scaled by power
      finalWorld={ x:visualLanding.x, y:visualLanding.y + T.ROLL_DIST*(0.5+resultPower*0.7) };
      finalPoint=landingToGroundAt(finalWorld, ringFixedU);
    }

    // GHOST (debug only): the trajectory this throw WOULD have taken with no
    // coercion. Only drawn on coerced trials — on a real throw it would sit
    // exactly under the live ball. It uses the plain U flight-and-roll model, so
    // it is the same path the live ball would have followed in the else-branch
    // above, and it runs on its own clock (FLIGHT_MS then ROLL_MS) rather than
    // the coerced ball's stretched roll.
    // Drawn on coerced trials (where it diverges from the live ball) AND on
    // UNMANIPULATED trials (where it must sit exactly under it). The U case is the
    // ground-truth check: if the ghost and the ball ever separate on a U trial, the
    // ghost's model has drifted from the one driving the real throw. Skipped only
    // in practice/void mode, where there is no field to read it against.
    ghostOn = !!(opts.showGhost && realLanding && !opts.voidMode);
    if(ghostOn){
      // same reference ring as the live ball, so the two are comparable
      const ringAtGhost = ringPosAt(RING.frozenAt != null
        ? RING.frozenAt : performance.now()+T.FLIGHT_MS);
      ghostLand = landingToGroundAt(realLanding, ringAtGhost);
      ghostFinal = landingToGroundAt({ x:realLanding.x,
                                       y:realLanding.y + T.ROLL_DIST*(0.5+resultPower*0.7) },
                                     ringAtGhost);
      ghostApex = 1.1 + resultPower*1.6;
    }

    phase='fly'; flyStart=performance.now();
  }

  function canvasXY(e){
    const rect=ctx.canvas.getBoundingClientRect();
    const scaleX=ctx.canvas.width/rect.width, scaleY=ctx.canvas.height/rect.height;
    const cx=(e.touches?e.touches[0].clientX:e.clientX)-rect.left;
    const cy=(e.touches?e.touches[0].clientY:e.clientY)-rect.top;
    return [cx*scaleX, cy*scaleY];
  }
  function pDown(e){ e.preventDefault(); const [x,y]=canvasXY(e); startDrag(x,y); }
  function pMove(e){ if(!dragging) return; e.preventDefault(); const [x,y]=canvasXY(e); moveDrag(x,y); }
  function pUp(e){ e.preventDefault(); endDrag(); }
  function cleanup(){ cancelAnimationFrame(raf);
    ctx.canvas.removeEventListener('pointerdown',pDown);
    window.removeEventListener('pointermove',pMove);
    window.removeEventListener('pointerup',pUp); }

  ctx.canvas.addEventListener('pointerdown',pDown);
  window.addEventListener('pointermove',pMove);
  window.addEventListener('pointerup',pUp);
  phase='aiming'; t0=performance.now(); raf=requestAnimationFrame(loop);
}

/* ===================== TIMELINE ===================== */
/* Build a VR-style .txt from the collected throw trials, matching the format of
   the VR study's BT_Prereg_*.txt files (CRLF line endings, per-trial blocks).
   Practice (warmup) throws are included as UNMANIPULATED, as in VR. Coordinates
   use the scored landing: point = [lateral_x, depth_y, 0]; distance from origin
   = hypot. As of CHANGE 1 the web now has VR's roll-up behaviour on coerced
   trials, so these three fields carry their VR meanings: LANDING POINT is the
   true first touch (LANDING_OFFSET short of the target), TARGET POINT is the
   coerced target, and ACTUAL FINAL POSITION is where the ball came to rest —
   which equals TARGET POINT, as it does in VR. */
function buildVRText(){
  const CRLF='\r\n';
  const rows=jsPsych.data.get().filter({trial_kind:'throw'}).values();
  const cond=(SESSION.condition||"").toUpperCase();
  const struct=SESSION.structure||"";
  let out=`PARTICIPANT: ${BT_CONFIG.participant}${CRLF}`;
  out+=`VARIANT: ${VARIANT_KEY}${CRLF}`;
  out+=`TEST BUILD: ${testSummary().map(r=>r[0]+'='+r[1]).join(' | ')}${CRLF}`;
  if(DEV.on) out+=`DEV RUN: yes${DEV.cond?' (condition forced to '+DEV.cond+')':''}${CRLF}`;
  if(PROLIFIC_PARAMS.prolific_pid){
    out+=`PROLIFIC_PID: ${PROLIFIC_PARAMS.prolific_pid}${CRLF}STUDY_ID: ${PROLIFIC_PARAMS.study_id}${CRLF}SESSION_ID: ${PROLIFIC_PARAMS.session_id}${CRLF}`;
  }
  out+=`CONDITION: ${cond}${CRLF}TEMPORAL PATTERN: ${struct}${CRLF}${CRLF}`;
  // warmup block first (labeled as warmup practice), then recorded trials
  let warmN=0, recN=0;
  rows.forEach(r=>{
    const scoredPt=`[${r.landing_x}, ${r.landing_y}, 0]`;          // scored (TARGET)
    const landPt=`[${r.vland_x!=null?r.vland_x:r.landing_x}, ${r.vland_y!=null?r.vland_y:r.landing_y}, 0]`;   // first touch
    const finalPt=`[${r.vfinal_x!=null?r.vfinal_x:r.landing_x}, ${r.vfinal_y!=null?r.vfinal_y:r.landing_y}, 0]`; // after roll
    const dist=r.dist_from_center;
    // CHANGE 3: the uncoerced counterfactual, logged on every trial.
    const realPt=`[${r.real_x!=null?r.real_x:''}, ${r.real_y!=null?r.real_y:''}, 0]`;
    const realD=(r.real_dist!=null?r.real_dist:'');
    // VR measures the unmanipulated distance at the RESTING position, not touchdown
    const restD=(TV.udist==='touchdown') ? dist : (r.rest_dist!=null?r.rest_dist:dist);  // TEST BUILD: Exp1 = touchdown
    if(!r.recorded){
      warmN++;
      out+=`WARMUP ${warmN}: UNMANIPULATED${CRLF}`;
      out+=`NATURAL LANDING POINT: ${landPt}${CRLF}`;
      out+=`DECELERATION POINT: ${landPt}${CRLF}`;
      out+=`ACTUAL FINAL POSITION: ${finalPt}${CRLF}`;
      out+=`EUCLIDEAN DISTANCE FROM ORIGIN: ${restD}${CRLF}${CRLF}`;
    } else {
      recN++;
      if(r.throw_type==='S'){
        out+=`TRIAL ${recN}: SUCCESS${CRLF}`;
        out+=`ZONE SIZE: ${r.zone_size}${CRLF}`;
        out+=`LANDING POINT: ${landPt}${CRLF}`;
        out+=`TARGET POINT: ${scoredPt}${CRLF}`;
        out+=`ACTUAL FINAL POSITION: ${finalPt}${CRLF}`;
        out+=`EUCLIDEAN DISTANCE FROM ORIGIN: ${dist}${CRLF}`;
        out+=`REAL (UNCOERCED) LANDING: ${realPt}${CRLF}`;
        out+=`REAL DISTANCE FROM ORIGIN: ${realD}${CRLF}${CRLF}`;
      } else if(r.throw_type==='F'){
        out+=`TRIAL ${recN}: FAILURE${CRLF}`;
        out+=`FAILURE ZONE: ${r.fail_side}${CRLF}`;
        out+=`LANDING POINT: ${landPt}${CRLF}`;
        out+=`TARGET POINT: ${scoredPt}${CRLF}`;
        out+=`ACTUAL FINAL POSITION: ${finalPt}${CRLF}`;
        out+=`EUCLIDEAN DISTANCE FROM ORIGIN: ${dist}${CRLF}`;
        out+=`REAL (UNCOERCED) LANDING: ${realPt}${CRLF}`;
        out+=`REAL DISTANCE FROM ORIGIN: ${realD}${CRLF}${CRLF}`;
      } else { // U
        out+=`TRIAL ${recN}: UNMANIPULATED${CRLF}`;
        out+=`NATURAL LANDING POINT: ${landPt}${CRLF}`;
        out+=`DECELERATION POINT: ${landPt}${CRLF}`;
        out+=`ACTUAL FINAL POSITION: ${finalPt}${CRLF}`;
        out+=`EUCLIDEAN DISTANCE FROM ORIGIN: ${restD}${CRLF}${CRLF}`;
      }
    }
  });
  // append the post-task questionnaire answers as a trailing block
  const q=(m)=>{const v=jsPsych.data.get().filter({measure:m}).last(1).values()[0];return v;};
  const rel=q('relative_skill_direction'), mag=q('relative_skill_magnitude');
  const mc=q('manipulation_check'), mw=q('manipulation_what'), demo=q('demographics');
  out+=`--- RESPONSES ---${CRLF}`;
  out+=`Q1 ABILITY CHANGE (better/worse/same): ${rel?rel.relative_skill:''}${CRLF}`;
  out+=`Q2 MAGNITUDE (1-10, if better/worse): ${(mag&&mag.magnitude!=null)?mag.magnitude:''}${CRLF}`;
  out+=`Q3 SUSPECTED MANIPULATION (yes/no): ${mc?(mc.suspected?'YES':'NO'):''}${CRLF}`;
  out+=`Q4 WHAT MANIPULATED (if yes): ${(mw&&mw.manip_text!=null)?mw.manip_text:''}${CRLF}`;
  out+=`Q5 AGE: ${demo?demo.demo_age:''}${CRLF}`;
  out+=`Q6 NATIVE LANGUAGE: ${demo?demo.demo_language:''}${CRLF}`;
  out+=`Q7 ETHNICITY: ${demo?demo.demo_ethnicity:''}${CRLF}`;
  out+=`Q8 GENDER: ${demo?demo.demo_gender:''}${CRLF}`;
  out+=`Q9 COLORBLINDNESS: ${demo?demo.demo_colorblind:''}${CRLF}`;
  out+=`Q10 ABLE TO FOCUS: ${demo?demo.demo_focus:''}${CRLF}`;
  out+=`Q11 ISSUES ENCOUNTERED: ${demo?demo.demo_issues:''}${CRLF}`;
  return out;
}

// Balanced condition assignment via DataPipe (server-coordinated). Falls back to
// random-per-device if no DataPipe ID or the request fails.
async function assignCondition(){
  if(BT_CONFIG.DATAPIPE_ID){
    try{
      const res=await fetch("https://pipe.jspsych.org/api/condition/",{
        method:"POST",
        headers:{ "Content-Type":"application/json", "Accept":"*/*" },
        body: JSON.stringify({ experimentID: BT_CONFIG.DATAPIPE_ID })
      });
      const j=await res.json();
      // DataPipe returns the assigned index; accept common shapes defensively.
      let idx = (typeof j.condition==='number') ? j.condition
              : (typeof j.data==='number') ? j.data
              : (j.data && typeof j.data.condition==='number') ? j.data.condition : null;
      // Modulo rather than a range check: with one pooled experiment the counter
      // is shared across variants, so an index can exceed this list. Wrapping
      // keeps assignment uniform instead of silently falling through to random.
      if(idx!=null && idx>=0){ return CONDITIONS[idx % CONDITIONS.length]; }
    }catch(e){ console.error('DataPipe condition assign failed, using random',e); }
  }
  // fallback: random per device
  return CONDITIONS[Math.floor(Math.random()*CONDITIONS.length)];
}

// Build the DataPipe save trials (official plugin). Two files per participant:
// the full raw jsPsych dataset as CSV (every trial, every field — nothing
// curated out) and the VR-format text summary. Both run as final timeline trials.
function makeSaveTrial(){
  return {
    type: jsPsychPipe,
    action: "save",
    experiment_id: BT_CONFIG.DATAPIPE_ID,
    filename: ()=>`${DEV.on?'DEV_':''}${BT_CONFIG.participant}_${VARIANT_KEY}.txt`,
    data_string: ()=>buildVRText()
  };
}
function makeRawSaveTrial(){
  return {
    type: jsPsychPipe,
    action: "save",
    experiment_id: BT_CONFIG.DATAPIPE_ID,
    filename: ()=>`${DEV.on?'DEV_':''}${BT_CONFIG.participant}_${VARIANT_KEY}.csv`,
    data_string: ()=>jsPsych.data.get().csv()
  };
}

// Backup save on tab close/reload: fires best-effort sendBeacon POSTs straight
// to DataPipe (bypasses jsPsych/the pipe plugin, since beforeunload can't await
// a fetch) so a closed tab or crash mid-session doesn't lose all data. Uses the
// same filenames as the final save trials, so they're simply overwritten by the
// real save if the participant finishes normally.
if(!BT_CONFIG.TESTING && BT_CONFIG.DATAPIPE_ID){
  window.addEventListener('beforeunload', function(){
    try{
      const txtBlob = new Blob([JSON.stringify({
        experimentID: BT_CONFIG.DATAPIPE_ID,
        filename: `${BT_CONFIG.participant}.txt`,
        data: buildVRText()
      })], { type: 'application/json' });
      navigator.sendBeacon('https://pipe.jspsych.org/api/data/', txtBlob);
      const csvBlob = new Blob([JSON.stringify({
        experimentID: BT_CONFIG.DATAPIPE_ID,
        filename: `${BT_CONFIG.participant}.csv`,
        data: jsPsych.data.get().csv()
      })], { type: 'application/json' });
      navigator.sendBeacon('https://pipe.jspsych.org/api/data/', csvBlob);
    }catch(e){ /* best-effort only */ }
  });
}

// Fullscreen enforcement + anti-cheat (disabled in TESTING mode). Shows a
// blocking overlay whenever the participant exits fullscreen mid-session, and
// disables right-click/copy/cut/paste so the target/answers can't be inspected
// or lifted out of the page.
if(!BT_CONFIG.TESTING){
  const fsOverlay = document.createElement('div');
  fsOverlay.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(255,255,255,0.97); z-index:99999; flex-direction:column; align-items:center; justify-content:center; text-align:center;';
  fsOverlay.innerHTML = `
    <p style="font-size:1.2em; max-width:500px; margin-bottom:24px; color:#12240f;">Please return to fullscreen to continue the experiment.</p>
    <button id="fs-return-btn" style="font-size:15px; font-weight:600; padding:10px 30px; border:none; border-radius:6px; background:#12240f; color:#fff; cursor:pointer;">Return to Fullscreen</button>
  `;
  document.body.appendChild(fsOverlay);
  document.getElementById('fs-return-btn').onclick = () => document.documentElement.requestFullscreen().catch(() => {});
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('copy',  e => e.preventDefault());
  document.addEventListener('cut',   e => e.preventDefault());
  document.addEventListener('paste', e => e.preventDefault());
  document.addEventListener('fullscreenchange', () => {
    fsOverlay.style.display = document.fullscreenElement ? 'none' : 'flex';
  });
}

const jsPsych = initJsPsych({
  on_finish: ()=>{
    if(BT_CONFIG.TESTING){ jsPsych.data.displayData(); return; }
    // Prolific participants: redirect to the study's completion URL. Everyone
    // else (direct/pilot links): show the plain thank-you screen.
    if(PROLIFIC_PARAMS.prolific_pid){
      window.location.href = PROLIFIC_REDIRECT_URL;
      return;
    }
    document.body.innerHTML='<div style="max-width:600px;margin:80px auto;font-family:sans-serif;'+
      'text-align:center;color:#12240f;"><h2>All done — thank you!</h2>'+
      '<p style="color:#4a5a46;">Your responses have been recorded. You can close this window.</p></div>';
  }
});

// Stamp every row of the raw CSV export with participant/recruitment IDs, same
// fields diff_time_sliders_adult_replication uses (subject_id/prolific_pid/
// study_id/session_id), so runs can be joined back to Prolific/DataPipe records.
jsPsych.data.addProperties({
  subject_id: BT_CONFIG.participant,
  prolific_pid: PROLIFIC_PARAMS.prolific_pid,
  study_id: PROLIFIC_PARAMS.study_id,
  session_id: PROLIFIC_PARAMS.session_id,
  // TEST BUILD: the chosen version, on every row
  test_preset: TV.preset, test_targets: TV.targets, test_roll: TV.roll,
  test_ball: TV.ball, test_udist: TV.udist, test_condition: TV.tcond
});

// Session state. condition/structure/trialManager are resolved before the throws.
const SESSION = { condition: null, structure:null, trialManager:null, blind:false };

function initSession(condition, blind){
  SESSION.condition = condition;
  SESSION.structure = STRUCTURES[condition];
  SESSION.trialManager = new TrialManager(SESSION.structure, condition);
  jsPsych.data.addProperties({ condition: condition }); // backfills into CSV once known
  SESSION.blind = !!blind;
}

function panel(html){ return `<div class="bt-panel bt-instructions">${html}</div>`; }

/* Read-gate: disable an instruction page's Continue button(s) for READ_GATE_MS so
   participants can't skip past without reading. Shows a live countdown on the
   button, then restores the real label and re-enables. Returned object is spread
   into a jsPsychHtmlButtonResponse trial (adds on_load; leaves everything else). */
const READ_GATE_MS = DEV.quick ? 0 : 5000;
function readGate(){
  return {
    on_load: function(){
      if(BT_CONFIG.TESTING) return;   // no forced wait while testing
      const btns = Array.from(document.querySelectorAll('.jspsych-btn'));
      if(!btns.length) return;
      const labels = btns.map(b=>b.innerHTML);
      const started = Date.now();
      btns.forEach(b=>{ b.disabled = true; b.style.opacity = 0.5; b.style.cursor = 'not-allowed'; });
      const tick = ()=>{
        const remain = Math.ceil((READ_GATE_MS - (Date.now()-started))/1000);
        if(remain > 0){
          btns.forEach((b,i)=>{ b.innerHTML = `${labels[i]} (${remain})`; });
          setTimeout(tick, 250);
        } else {
          btns.forEach((b,i)=>{ b.disabled=false; b.style.opacity=''; b.style.cursor=''; b.innerHTML=labels[i]; });
        }
      };
      tick();
    }
  };
}

// Testing-only condition picker. Random secretly selects one and does not reveal
// it; the true condition is still logged in the data (on each throw via SESSION).
const conditionPicker={type:jsPsychHtmlButtonResponse,
  stimulus:panel(`<h2>Testing — choose condition</h2>
    <p style="color:#4a5a46;font-size:13px;">Variant: <b>${VARIANT_KEY}</b></p>
    <p>For piloting only. "Random (blind)" secretly picks one of the three so you
    can test without knowing which. The true condition is still recorded in the data.</p>`),
  choices:['Improvement','Disimprovement','Stochastic','Unmanipulated','Random (blind)'],
  data:{ screen:'picker' },
  on_finish:(d)=>{
    const map=['improvement','stochastic','unmanipulated'];
    const idx = Number(d.response);
    let condition, blind;
    if(idx>=0 && idx<3){ condition=map[idx]; blind=false; }
    else { condition=map[Math.floor(Math.random()*3)]; blind=true; }
    initSession(condition, blind);
    d.picked_condition = condition;   // logged so you can verify what Random chose
    d.picked_blind = blind;
  }};

const consentTrial={type:jsPsychHtmlButtonResponse,
  stimulus:`
    <div class="bt-consent">
      <p>By agreeing to take part in this research, you agree to play a slingshot game. This experiment will take approximately 10 minutes to complete.</p>
      <p>By answering the following questions, you are participating in a study being performed by cognitive scientists in the Stanford Department of Psychology. If you have questions about this research, please contact us at <a href="mailto:sociallearninglab@stanford.edu">sociallearninglab@stanford.edu</a>.</p>
      <p>You must be at least 18 years old to participate. Your participation in this research is voluntary. You may decline to answer any or all of the following questions. You may decline further participation, at any time, without adverse consequences. Your anonymity is assured; the researchers who have requested your participation will not receive any personal information about you.</p>
    </div>
  `,
  choices:['I AGREE'],
  data:{ screen:'consent' },
  on_load:function(){
    if(BT_CONFIG.TESTING) return;
    // Attach directly to the click (rather than trial on_finish, which fires
    // after jsPsych's internal promise chain — that microtask gap is enough
    // for some browsers to silently refuse requestFullscreen() as no longer
    // being "in response to a user gesture"). This runs synchronously inside
    // the actual click event, so it's never rejected for that reason.
    const btn=document.querySelector('.jspsych-btn');
    if(btn) btn.addEventListener('click', function(){
      document.documentElement.requestFullscreen().catch(e=>console.warn('Fullscreen request failed:', e));
    });
  }};

// ==========================================================================
// TODO(mic-test): ported from diff_time_sliders_adult_replication for parity.
// Two-prong has NO verbal/audio task downstream — nothing reads mic_access,
// peak_volume, or blocks_audio. This trial exists only to gate entry on a
// working microphone and captures a short "blocks" recording as base64 in
// the trial data, matching the source study exactly. Remove this trial (and
// its timeline entry below) if you don't actually need a mic check/recording.
// ==========================================================================
const micTestTrial = {
  type: jsPsychHtmlButtonResponse,
  stimulus: panel(`
    <h2>Microphone Test</h2>
    <p>Before we begin, we want to check that you have an active microphone.</p>
    <p>When prompted, please <b>allow</b> microphone access, then say the word <b>"slingshot"</b> out loud.</p>
    <div id="mic-test-area" style="margin:30px auto;text-align:center;">
      <svg id="mic-icon" width="120" height="120" viewBox="0 0 24 24" fill="none" style="transition:all 0.3s;">
        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" fill="#ccc" id="mic-body"/>
        <path d="M19 10v2a7 7 0 0 1-14 0v-2" stroke="#ccc" stroke-width="1.5" stroke-linecap="round" id="mic-arc"/>
        <line x1="12" y1="19" x2="12" y2="23" stroke="#ccc" stroke-width="1.5" stroke-linecap="round" id="mic-stem"/>
        <line x1="8" y1="23" x2="16" y2="23" stroke="#ccc" stroke-width="1.5" stroke-linecap="round" id="mic-base"/>
      </svg>
      <div id="mic-status" style="font-size:15px;margin-top:16px;color:#4a5a46;">
        Waiting for microphone access...
      </div>
    </div>
  `),
  choices: ['Continue'],
  data: { screen: 'mic_test' },
  on_load: function(){
    const micBody = document.getElementById('mic-body');
    const micArc = document.getElementById('mic-arc');
    const micStem = document.getElementById('mic-stem');
    const micBase = document.getElementById('mic-base');
    const status = document.getElementById('mic-status');
    const btn = document.querySelector('.jspsych-btn');
    const micData = { mic_access:false, peak_volume:0, time_to_pass_ms:null, blocks_audio:null };
    const THRESHOLD = 0.3;
    let passed = false, stream = null, audioReady = false;

    if(btn){ btn.disabled = true; btn.style.opacity = 0.5; btn.style.cursor = 'not-allowed'; }
    // The mic permission prompt can kick some browsers out of fullscreen (entered
    // right after consent). Re-request it on this Continue click — a fresh, direct
    // user gesture — as a second layer on top of the "Return to Fullscreen" overlay
    // that already appears automatically (via the global fullscreenchange listener)
    // if a participant exits fullscreen at any other point in the task.
    if(!BT_CONFIG.TESTING && btn){
      btn.addEventListener('click', function(){
        document.documentElement.requestFullscreen().catch(e=>console.warn('Fullscreen request failed:', e));
      });
    }

    function setMicColor(color){
      micBody.setAttribute('fill', color);
      micArc.setAttribute('stroke', color);
      micStem.setAttribute('stroke', color);
      micBase.setAttribute('stroke', color);
    }
    function enableIfReady(){
      if(passed && audioReady && btn){ btn.disabled=false; btn.style.opacity=''; btn.style.cursor=''; }
    }

    navigator.mediaDevices.getUserMedia({ audio:true }).then(function(s){
      stream = s;
      micData.mic_access = true;
      const startTime = performance.now();
      status.textContent = 'Listening — say "slingshot"';
      status.style.color = '#12240f';

      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const mediaRecorder = new MediaRecorder(stream);
      const audioChunks = [];
      mediaRecorder.ondataavailable = (e)=>audioChunks.push(e.data);
      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunks, { type: mediaRecorder.mimeType });
        const reader = new FileReader();
        reader.onloadend = () => {
          micData.blocks_audio = reader.result.split(',')[1];
          audioReady = true;
          enableIfReady();
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorder.start();

      function updateMeter(){
        if(passed) return;
        analyser.getByteTimeDomainData(dataArray);
        let maxVal = 0;
        for(let i=0;i<dataArray.length;i++){
          const v = Math.abs(dataArray[i]-128)/128;
          if(v>maxVal) maxVal=v;
        }
        if(maxVal>micData.peak_volume) micData.peak_volume = maxVal;
        if(maxVal>=THRESHOLD){
          passed = true;
          micData.time_to_pass_ms = Math.round(performance.now()-startTime);
          setMicColor('#2e7d32');
          status.style.display = 'none';
          setTimeout(()=>{
            mediaRecorder.stop();
            stream.getTracks().forEach(t=>t.stop());
            audioCtx.close();
          }, 1000);
        } else {
          requestAnimationFrame(updateMeter);
        }
      }
      requestAnimationFrame(updateMeter);
    }).catch(function(err){
      micData.mic_access = false;
      micData.mic_error = err.message;
      status.textContent = 'Microphone access denied. Please allow microphone access and reload the page.';
      status.style.color = '#b22222';
    });

    const origFinish = jsPsych.getCurrentTrial().on_finish;
    jsPsych.getCurrentTrial().on_finish = function(data){
      data.mic_access = micData.mic_access;
      data.peak_volume = Math.round(micData.peak_volume*1000)/1000;
      data.time_to_pass_ms = micData.time_to_pass_ms;
      if(micData.blocks_audio) data.blocks_audio = micData.blocks_audio;
      if(micData.mic_error) data.mic_error = micData.mic_error;
      if(origFinish) origFinish(data);
    };
  }
};

const intro={type:jsPsychHtmlButtonResponse,stimulus:panel(`
  <p>In this task, you will be asked to use a slingshot to throw a ball towards a target on the ground.
  <b>Your goal is to land the ball as close to the center of the target as possible</b>.</p>`),
  choices:['Continue'], ...readGate()};

// Static preview of the field/target — a snapshot from the same drawScene()
// renderer used in live throws, so it always matches the real game exactly
// (no separate image asset to keep in sync).
const fieldPreview={type:jsPsychHtmlButtonResponse,
  stimulus:`<div class="bt-stage-wrap">
      <canvas class="bt-field" id="bt-field-preview" width="${FIELD.w}" height="${FIELD.h}"></canvas>
      <div class="bt-sub">This is the field. The dashed circle is the target — You will try to land the ball as close to its center as you can.</div>
    </div>`,
  choices:['Continue'],
  data:{ screen:'field_preview' },
  on_load:function(){
    const canvas=document.getElementById('bt-field-preview');
    resetRingForTrial(); (function pv(){ drawScene(canvas.getContext('2d'), performance.now()); requestAnimationFrame(pv); })();
    readGate().on_load();
  }};

const practiceExplainer={type:jsPsychHtmlButtonResponse,stimulus:panel(
  `<p>First, you will have two practice throws without the field in order to
  understand the controls.</p>`),
  choices:['Continue'], ...readGate()};

const mechExplain1={type:jsPsychHtmlButtonResponse,stimulus:panel(
  `<p>Throw the ball like a slingshot. <b>Press on the ball and drag backward</b>
   (down and to the side), then <b>release to launch</b> it in an arc toward the
   target.</p>`),
  choices:['Continue'], ...readGate()};

const mechExplain2={type:jsPsychHtmlButtonResponse,stimulus:panel(
  `<p>You will notice that when you pull back, the slingshot will begin to wobble.
   Part of the task is to learn how to shoot with this wobble.</p>`),
  choices:['Continue'], ...readGate()};

const mechExplain3={type:jsPsychHtmlButtonResponse,stimulus:panel(
  `<p><b>How far you pull</b> sets the power — pull more to throw further, less to
   fall short. <b>Which way you pull</b> sets your aim left or right.</p>
   <p>Like a real throw, it won't be perfectly precise every time — give it a few
   tries to get a feel for it.</p>`),
  choices:['Continue'], ...readGate()};

function makeThrowTrial({isPractice, label}){
  return {
    type: jsPsychHtmlKeyboardResponse,
    choices: "NO_KEYS",
    stimulus: `<div class="bt-stage-wrap">
        <div class="bt-status" id="bt-status"></div>
        <canvas class="bt-field" id="bt-field" width="${FIELD.w}" height="${FIELD.h}"></canvas>
        <div class="bt-sub" id="bt-sub"></div></div>`,
    on_load: function(){
      const canvas=document.getElementById('bt-field'), ctx=canvas.getContext('2d');
      resetRingForTrial();     // MOVING TARGET: new phase (and depth) per trial
      document.getElementById('bt-status').textContent = isPractice ? 'Practice throw'
        : V.motion ? 'Throw as close to the moving target as you can' : 'Throw as close to the center as you can';
      const type = isPractice ? 'PRACTICE' : SESSION.trialManager.getCurrentTrialType();

      // Decide the landing at release, from the participant's control.
      //   aim   (pull sideways; 0 = straight) -> sets failure side for F
      //   power in [0,1] (pull length) -> depth
      // Returns {scored, visual}. CHANGE 1: on coerced (S/F) trials these are now
      // the SAME point. VR has no scored/visual distinction — the ball physically
      // goes to the coerced target and that position is what gets logged — so the
      // web task no longer re-derives a separate display position either. The
      // ball still *reads* as the participant's own throw because the engine
      // already picks the failure side from their aim (generateTargetPoint's
      // throwDirX), and because the flight starts at their actual release point.
      // The REAL landing is now computed on EVERY trial, coerced ones included.
      // On a coerced trial it is counterfactual — where the throw WOULD have gone
      // from their pull alone — and it is what the ghost ball draws and what
      // real_x/real_y/real_dist record. It is the only per-participant-varying
      // accuracy signal in the task (the coerced distances are fixed by CHANGE 2),
      // so it is what a per-participant skill slope gets fit to.
      function getOutcome(aim, power){
        const real = realLandingFromControl(power, aim);
        if(isPractice || type==='U'){
          // real throw: skill decides, and it is shown exactly as scored.
          return { scored:real, visual:{x:real.x, y:real.y}, real };
        }
        const scored = SESSION.trialManager.generateTargetPoint(aim);

        if(TV.rival){

          // Exp2's target: the sampled bearing, the fixed radius.

          const fixedS=[1.05,0.75,0.45,0.15], fixedF=[4.0,3.5,3.0];

          const tmr=SESSION.trialManager, pickr=(a,i)=>a[Math.min(i,a.length)-1];

          let rs;

          if(type==='S'){ const rr=pickr(fixedS,tmr._count('S')), an=Math.atan2(scored.y,scored.x);

                          rs={x:rr*Math.cos(an), y:rr*Math.sin(an)}; }

          else          { rs={x:(aim<0?-1:1)*pickr(fixedF,tmr._count('F')), y:0}; }

          const gg=_l2g_clamped(rs);

          const dxr=gg.x-0, ddr=gg.d-THROWER_D, lenr=Math.hypot(dxr,ddr)||1;

          const offr=Math.max(0, Math.min(LANDING_OFFSET, lenr-0.5));

          TRAILS.live=[]; TRAILS.rival=[];
          RIVAL.active=true; RIVAL.scored=rs;

          RIVAL.land={ x:gg.x-(dxr/lenr)*offr, d:Math.max(THROWER_D+0.3, gg.d-(ddr/lenr)*offr) };

          RIVAL.rest=gg; RIVAL.apex=1.1+power*1.6;

          RIVAL.rollMs=Math.round(THROW_TUNING.ROLL_MS*Math.max(0.6,Math.min(2.6,offr/THROW_TUNING.ROLL_DIST)));

        }


        if(TV.compare){
          // same pull, four experiments. Ordinals are 1-based and count the
          // trial being thrown now, matching the engine's own _count().
          const tm = SESSION.trialManager;
          COMPARE.active = true;
          COMPARE.rows = compareOutcomes(type, tm._count('S'), tm._count('F'),
                                         aim, power, scored);
        }

        /* ORIGINAL ROLL (restored verbatim from c33948a, 27 Aug 2026).
           The pre-2026-10 build did NOT show the ball resting on the coerced
           target. It derived a separate DISPLAYED landing — same distance from
           centre as the scored one, but rotated to point the way the player
           pulled — and then rolled the ball a further ROLL_DIST past it. The
           consequence, which is the point of reproducing it: every success came
           to rest roughly 1.5 units from centre regardless of ordinal, so the
           improvement was never visible on screen. */
        if(V.originalRoll){
          const T = THROW_TUNING;
          const intendedX = aim * T.LATERAL_MAX;
          const scoredDist = Math.hypot(scored.x, scored.y);
          let vx, vy;
          if(type==='F'){
            const sideSign = intendedX>=0 ? 1 : -1;
            const lateralShare = Math.min(Math.abs(intendedX)/T.LATERAL_MAX, 1);
            const baseLat = scoredDist * (0.4 + 0.45*lateralShare);
            const wob = Math.max(-0.6*baseLat, Math.min(0.6*baseLat, noise()*T.RELEASE_NOISE));
            vx = sideSign * (baseLat + Math.abs(wob)*Math.sign(noise()||1));
            if(sideSign>0) vx=Math.max(vx, 0.15*scoredDist);
            else vx=Math.min(vx, -0.15*scoredDist);
            vy = (scored.y>=0?1:-1) * Math.sqrt(Math.max(0, scoredDist*scoredDist - vx*vx));
          } else {
            vx = scored.x*0.6 + intendedX*0.15 + noise()*T.RELEASE_NOISE*0.6;
            vy = scored.y + noise()*T.RELEASE_NOISE*0.6;
          }
          return { scored, visual:{x:vx, y:vy}, real };
        }

        // current behaviour: one point, displayed and logged.
        return { scored, visual:{x:scored.x, y:scored.y}, real };
      }

      runThrow(ctx, {
        voidMode: isPractice,
        // coerced trials land short of the target and roll onto it (VR behaviour)
        // originalRoll sends coerced trials down the same path a real throw
        // takes: land where the displayed landing says, then roll PAST it.
        rollToTarget: (!isPractice && type!=='U' && !V.originalRoll),
        showGhost: GHOST,          // debug only; ?ghost=1
        ghostLabel: type,
        getOutcome,
        onDone: (res)=>{
          // Match the VR data scheme (record_trial_data + the experiment_started
          // logic). In VR, warmup throws run the SAME unmanipulated path and are
          // typed 'U'; recorded trials are logged by true type: 'S'/'F'/'U'.
          // We distinguish warmup from the recorded block with `recorded`, not a
          // separate type label (VR distinguishes by timing, before/after start).
          const loggedType = isPractice ? 'U' : type;   // warmup = U, as in VR
          // failure side (VR logs LEFT/RIGHT): VR uses throw_direction[0]<0 => RIGHT.
          // Our aim<0 => RIGHT zone (matches). Derive from the scored landing x sign.
          const failSide = (loggedType==='F') ? (res.landing.x<0 ? 'RIGHT' : 'LEFT') : null;
          const rec={
            trial_kind: 'throw',
            participant: BT_CONFIG.participant,
            variant: VARIANT_KEY,                         // which arm this run is
            sampled_zones: !!V.sampledZones,              // true = original random-draw targets
            dev_run: DEV.on,                              // true = a ?cond= / ?quick= test run
            dev_forced_condition: DEV.cond || null,
            ring_radius: V.ringRadius,
            ring_dashed: V.ringDashed,
            wobble_mult: V.wobble,
            condition: SESSION.condition,                 // TRUE condition, per run
            recorded: !isPractice,                        // false = warmup (pre-start)
            throw_type: loggedType,                       // 'S' | 'F' | 'U' (our field; trial_type is reserved by jsPsych)
            trial_number: isPractice?null:(SESSION.trialManager.trialCount+1),
            landing_x:+res.landing.x.toFixed(3), landing_y:+res.landing.y.toFixed(3),
            dist_from_center:+res.dist.toFixed(3),        // Euclidean from center (SCORED, VR-faithful)
            // first touch vs final resting position (after roll), matching VR's
            // LANDING POINT vs ACTUAL FINAL POSITION. On coerced trials vfinal_*
            // now equals landing_* by construction (CHANGE 1) — the ball rests on
            // the coerced target — and vland_* is LANDING_OFFSET short of it.
            vland_x:+(res.landingPoint?res.landingPoint.x:res.landing.x).toFixed(3),
            vland_y:+(res.landingPoint?res.landingPoint.y:res.landing.y).toFixed(3),
            vfinal_x:+(res.finalPoint?res.finalPoint.x:res.landing.x).toFixed(3),
            vfinal_y:+(res.finalPoint?res.finalPoint.y:res.landing.y).toFixed(3),
            // REAL (uncoerced) landing — recorded on EVERY trial, for every
            // participant, whether or not the ghost was drawn. On S/F this is
            // counterfactual: where their pull would have put the ball with no
            // manipulation. This is the per-participant accuracy signal the
            // skill-slope analysis is fit to (the coerced distances are fixed
            // across participants by CHANGE 2 and carry no individual variance).
            real_x: res.real? +res.real.x.toFixed(3) : null,
            real_y: res.real? +res.real.y.toFixed(3) : null,
            real_dist: res.real? +Math.hypot(res.real.x,res.real.y).toFixed(3) : null,
            ghost_shown: GHOST,
            // MOVING TARGET state for this trial
            ring_mode: TARGET_MOTION.MODE,
            ring_freeze: 'release',   // ring halts when the pouch is released
            // where the ring actually sat for this throw — the landing is an
            // offset from THIS, not from (0, RING_D), so analysis needs it.
            ring_fixed_x: RING.fixedPos? +RING.fixedPos.x.toFixed(3) : null,
            ring_fixed_d: RING.fixedPos? +RING.fixedPos.d.toFixed(3) : null,
            ring_base_d: +RING.baseD.toFixed(3),
            ring_phase: +RING.phase.toFixed(3),
            ring_period_ms: TARGET_MOTION.PERIOD_MS,
            ring_amplitude: TARGET_MOTION.AMPLITUDE,          // configured
            ring_amplitude_effective: +RING_AMPLITUDE.toFixed(3), // after bounding
            // Distance of the RESTING position from the target centre. VR measures
            // its EUCLIDEAN DISTANCE FROM ORIGIN here, not at touchdown. On coerced
            // trials this equals dist_from_center (the ball rests on the target); on
            // U trials it is the touchdown plus the forward roll.
            rest_dist: +Math.hypot(
                (res.finalPoint? res.finalPoint.x : res.landing.x),
                (res.finalPoint? res.finalPoint.y : res.landing.y)).toFixed(3),
            aim:+res.aim.toFixed(3), power:+res.power.toFixed(3),
            hold_ms: res.holdMs,                          // time the ball was held/pulled before release
            zone_size:(!isPractice && type==='S')?SESSION.trialManager.getSuccessZoneSize():null,
            fail_side: failSide
          };
          if(!isPractice && type) SESSION.trialManager.advanceTrial();
          if(TV.compare || TV.rival){
            // Compare mode: hold the frame so the overlay can actually be read,
            // and wait for a click before moving on. The 500 ms auto-advance
            // below is fine for a real run but gives no time to compare four
            // outcomes against each other.
            const _sub = document.getElementById('bt-sub');
            if(_sub) _sub.textContent =
              (TV.rival ? 'Exp1 (orange) vs Exp2 (blue) from one pull — click anywhere to throw again.'
                        : 'Four outcomes from this one pull — click anywhere for the next throw.');
            const _go = function(){
              document.removeEventListener('click', _go);
              document.removeEventListener('keydown', _go);
              jsPsych.finishTrial(rec);
            };
            setTimeout(function(){
              document.addEventListener('click', _go);
              document.addEventListener('keydown', _go);
            }, 250);           // ignore the click that released the ball
            return;
          }
          setTimeout(()=>jsPsych.finishTrial(rec),500);
        }
      });
    }
  };
}

const relativeSkill={type:jsPsychHtmlButtonResponse,
  stimulus:panel(`<h2>A few questions</h2><p>Do you think your ability at this ball
  throwing task got <b>better</b>, <b>worse</b>, or <b>stayed the same</b>?</p>`),
  choices:['Better','Worse','Stayed the same'], data:{measure:'relative_skill_direction'},
  on_finish:(d)=>{ d.relative_skill=['better','worse','same'][d.response]; }};

const magnitude={ timeline:[{type:jsPsychHtmlButtonResponse,
  stimulus:function(){
    const l=jsPsych.data.get().filter({measure:'relative_skill_direction'}).last(1).values()[0];
    const word = (l && l.relative_skill==='worse') ? 'worse' : 'better';
    return panel(`<p>On a scale from <b>1</b> to <b>10</b>, how much <b>${word}</b> did you get?</p>
  <div style="max-width:460px;margin:22px auto 4px;">
    <input type="range" id="bt-mag" min="1" max="10" step="1" value="5"
           style="width:100%;height:28px;cursor:pointer;">
    <div style="display:flex;justify-content:space-between;font-size:12px;color:#4a5a46;margin-top:2px;">
      <span>1 — minimally ${word}</span><span>10 — substantially ${word}</span></div>
    <div style="text-align:center;margin-top:12px;font-size:20px;font-weight:700;color:#12240f;">
      Your rating: <span id="bt-mag-val">—</span></div>
  </div>`);
  },
  choices:['Continue'], data:{measure:'relative_skill_magnitude'},
  on_load:function(){
    const slider=document.getElementById('bt-mag');
    const out=document.getElementById('bt-mag-val');
    const btn=document.querySelector('.jspsych-btn');
    // require an explicit interaction before Continue works, so there is no
    // silent default rating. Slider is integer-only (step=1).
    window.__mag=null;
    if(btn){ btn.disabled=true; btn.style.opacity=0.5; btn.style.cursor='not-allowed'; }
    const commit=()=>{ window.__mag=parseInt(slider.value,10); out.textContent=window.__mag;
      if(btn){ btn.disabled=false; btn.style.opacity=''; btn.style.cursor=''; } };
    if(slider){ slider.addEventListener('input', commit); slider.addEventListener('change', commit); }
  },
  on_finish:(d)=>{ d.magnitude = (window.__mag!=null?window.__mag:null); }}],
  conditional_function:()=>{ const l=jsPsych.data.get().filter({measure:'relative_skill_direction'}).last(1).values()[0];
    return l && (l.relative_skill==='better'||l.relative_skill==='worse'); }};

const manipCheck={type:jsPsychHtmlButtonResponse,
  stimulus:panel(`<p>During the task, did you think that any aspect of your
    environment or ball throws were being <b>manipulated or altered</b>?</p>`),
  choices:['No','Yes'], data:{measure:'manipulation_check'},
  on_finish:(d)=>{ d.suspected = (d.response===1); }};

// Conditional follow-up: only shown if they answered "Yes" above.
const manipWhat={ timeline:[{type:jsPsychHtmlButtonResponse,
  stimulus:panel(`<p>What do you think was manipulated or altered?</p>
    <textarea id="bt-manip" rows="4" style="width:100%;font-size:15px;padding:8px;box-sizing:border-box;"></textarea>`),
  choices:['Continue'], data:{measure:'manipulation_what'},
  on_load:function(){
    const el=document.getElementById('bt-manip');
    if(el) el.addEventListener('input', ()=>{ window.__manip=el.value; });
    window.__manip='';
  },
  on_finish:(d)=>{ d.manip_text = window.__manip||''; }}],
  conditional_function:()=>{
    const l=jsPsych.data.get().filter({measure:'manipulation_check'}).last(1).values()[0];
    return l && l.suspected;   // only ask "what" if they answered Yes
  }};

// Ported from diff_time_sliders_adult_replication's demographicsTrial. That
// version uses the survey-html-form plugin (not loaded here); rebuilt as a
// plain button-response trial with manual input capture to match how the
// rest of two-prong's free-response screens (manipWhat, above) work,
// rather than adding a new plugin dependency for one trial.
const demographicsTrial={type:jsPsychHtmlButtonResponse,
  stimulus:panel(`<p>Finally, we have a few demographic questions for you.</p>
    <div style="text-align:left;max-width:460px;margin:0 auto;">
      <p>How old are you? <input type="text" id="bt-demo-age" size="5"></p>
      <p>What is your native/first language? <input type="text" id="bt-demo-language" size="20"></p>
      <p>What is your ethnicity?
        <select id="bt-demo-ethnicity">
          <option value="">-- Select --</option>
          <option value="white">White</option>
          <option value="hispanic">Hispanic or Latino</option>
          <option value="asian">Asian/Pacific Islander</option>
          <option value="black">Black or African American</option>
          <option value="native">Native American</option>
          <option value="other">Other</option>
        </select>
      </p>
      <p>What is your gender?
        <select id="bt-demo-gender">
          <option value="">-- Select --</option>
          <option value="male">Male</option>
          <option value="female">Female</option>
          <option value="other">Other</option>
        </select>
      </p>
      <p>Do you have any colorblindness? <input type="text" id="bt-demo-colorblind" size="20"></p>
      <p>Were you able to focus throughout the experiment?
        <select id="bt-demo-focus">
          <option value="">-- Select --</option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
          <option value="kind of">Kind of</option>
        </select>
      </p>
      <p>Did you run into any issues? <input type="text" id="bt-demo-issues" size="40"></p>
    </div>`),
  choices:['Continue'], data:{measure:'demographics'},
  on_load:function(){
    const fields=['age','language','ethnicity','gender','colorblind','focus','issues'];
    window.__demo={};
    fields.forEach(f=>{
      const el=document.getElementById('bt-demo-'+f);
      if(!el) return;
      window.__demo[f]='';
      el.addEventListener('input', ()=>{ window.__demo[f]=el.value; });
      el.addEventListener('change', ()=>{ window.__demo[f]=el.value; });
    });
  },
  on_finish:(d)=>{
    const m=window.__demo||{};
    d.demo_age=m.age||''; d.demo_language=m.language||''; d.demo_ethnicity=m.ethnicity||'';
    d.demo_gender=m.gender||''; d.demo_colorblind=m.colorblind||''; d.demo_focus=m.focus||'';
    d.demo_issues=m.issues||'';
  }};

const debrief={type:jsPsychHtmlButtonResponse,stimulus:panel(`<h2>Thank you</h2>
  <p>Thank you for participating in our study! During this experiment, you were
  instructed to engage in a slingshot game. We asked you to attempt to achieve a
  goal across repeated attempts and then assess your ability or skill at this
  task.</p>
  <p>Unbeknownst to you, we manipulated aspects of the scene throughout your
  participation in the study. For example, we may have altered the trajectory of
  the ball as you threw it or the outcomes you observed. Later, you were asked a
  set of questions to see if you noticed these changes. We withhold this
  information from participants as they engage in the study in order to
  investigate the impact that these physical manipulations have on participants'
  judgments of their ability and skill at a novel task.</p>
  <p>If you have any questions or would like to have your data withdrawn from
  this study, please email
  <a href="mailto:sociallearninglab@stanford.edu">sociallearninglab@stanford.edu</a>.</p>
  <p>Best,<br>Stanford Social Learning Lab</p>`),
  choices:['Continue'], ...readGate()};

// TEST BUILD: shown at the start of every run. Confirms the version and starts
// a fresh session in the chosen condition (so "Play again" restarts cleanly).
const versionScreen={type:jsPsychHtmlButtonResponse,
  stimulus:()=>panel(`<h2>Test run</h2>
    <table style="margin:0 auto 10px;border-collapse:collapse;text-align:left;font-size:15px;">
    ${testSummary().map(r=>`<tr><td style="padding:3px 14px 3px 0;color:#4a5a46;">${r[0]}</td><td style="padding:3px 0;"><b>${r[1]}</b></td></tr>`).join('')}
    </table><p style="color:#4a5a46;font-size:13px;">Practice throws, then 7 recorded throws in this version.</p>`),
  choices:['Start','Change version'],
  data:{ screen:'test_version' },
  on_finish:(d)=>{
    if(d.response===1){ testChangeVersion(); return; }
    initSession(TV.tcond, false);
  }};
function testChangeVersion(){
  const q = new URLSearchParams(window.location.search); q.delete('tv');
  window.location.search = q.toString();
}
function testDownload(name, text, type){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type:type}));
  a.download=name; document.body.appendChild(a); a.click(); a.remove();
}

// End screen: Play again (restart) or Show data (on-screen table). TESTING only;
// real runs just end. Kept as a looping node so "Play again" restarts cleanly.
const endScreen={type:jsPsychHtmlButtonResponse,
  stimulus:panel(`<h2>Done</h2>
    <p>You can replay the task or view the data collected in this run.</p>
    <p style="color:#4a5a46;font-size:14px;">(Test build — nothing is uploaded. Download saves this run's files to your computer.)</p>`),
  choices:['Play again (same version)','Change version','Show data'],
  data:{ screen:'end' },
  // TEST BUILD: download button that does not end the screen
  on_load:()=>{
    const btn=document.createElement('button');
    btn.textContent='Download this run (.txt + .csv)';
    btn.className='jspsych-btn'; btn.style.cssText='display:block;margin:14px auto 0;';
    btn.onclick=()=>{
      const base=`TEST_${TV.preset}_${TV.tcond}_${BT_CONFIG.participant}`;
      testDownload(base+'.txt', buildVRText(), 'text/plain');
      testDownload(base+'.csv', jsPsych.data.get().csv(), 'text/csv');
    };
    const host=document.querySelector('#jspsych-html-button-response-btngroup') ||
               document.querySelector('.jspsych-content');
    if(host) host.parentNode.insertBefore(btn, host.nextSibling);
  },
  on_finish:(d)=>{
    d.play_again = (d.response===0);
    if(d.response===1){ testChangeVersion(); return; }
    if(d.response===2){
      jsPsych.data.displayData();
      // add a Back button below the data table to restart the game
      const back=document.createElement('button');
      back.textContent='← Back / Play again';
      back.style.cssText='display:block;margin:16px auto;padding:12px 22px;font-size:16px;'+
        'font-weight:600;background:#12240f;color:#fff;border:0;border-radius:8px;cursor:pointer;';
      back.onclick=()=>location.reload();
      document.body.appendChild(back);
    }
  }};

// All three conditions have the same number of throws.
const NUM_THROWS = STRUCTURES.improvement.length; // 7

// One full run of the task as a timeline array.
function buildRun(){
  const tl=[];
  if(!TV.rival && !TV.compare){
    tl.push(versionScreen);   // TEST BUILD: replaces the condition picker; (re)starts the session
  } else {
    // Fixed-comparison modes have nothing to confirm, so the version screen is
    // skipped — but it was also what called initSession(). Do it here, or the
    // trial manager is never built and the first throw dies on a black canvas.
    initSession(TV.tcond, false);
  }
  tl.push(intro, fieldPreview, practiceExplainer, mechExplain1, mechExplain2, mechExplain3);
  const nPractice = DEV.quick ? 0 : BT_CONFIG.practiceThrows;
  for(let i=0;i<nPractice;i++) tl.push(makeThrowTrial({isPractice:true}));
  tl.push({type:jsPsychHtmlButtonResponse,stimulus:panel(`<p>${V.motion ? 'The target <b>moves</b>. ' : ''}Throw the ball as close to the <b>center</b> of the target as you can.</p>`),
    choices:['Continue'], ...readGate()});
  for(let i=0;i<NUM_THROWS;i++) tl.push(makeThrowTrial({isPractice:false}));
  tl.push(relativeSkill, magnitude, manipCheck, manipWhat, demographicsTrial, debrief);
  if(!BT_CONFIG.TESTING && BT_CONFIG.DATAPIPE_ID){ tl.push(makeRawSaveTrial(), makeSaveTrial()); }
  return tl;
}

// Replay loop (TESTING only): run task -> end screen -> repeat if "Play again".
const replayLoop={
  timeline: BT_CONFIG.TESTING ? [{timeline: buildRun()}, endScreen] : [{timeline: buildRun()}],
  loop_function: ()=>{
    if(!BT_CONFIG.TESTING) return false;
    const end=jsPsych.data.get().filter({screen:'end'}).last(1).values()[0];
    return !!(end && end.play_again);
  }
};

const timeline=[consentTrial,
  ...((BT_CONFIG.TESTING || DEV.quick) ? [] : [micTestTrial]),
  replayLoop];

// Startup: in pilot mode, assign a (balanced) condition BEFORE running. In testing
// mode, the picker sets the condition instead.
async function startExperiment(){
  // === TESTING OVERRIDE: force a single condition for every run. ===
  // Leave null for real participants (normal balanced/picker assignment).
  const FORCE_CONDITION = null;   // e.g. "improvement" to force, for local testing only
  if(FORCE_CONDITION){
    initSession(FORCE_CONDITION, false);
    jsPsych.run(timeline);
    return;
  }

  // ?cond= forces a condition WITHOUT calling DataPipe, so a test run leaves the
  // balancing counter untouched. (A normal page load consumes an index whether
  // or not the participant finishes.)
  // A variant may pin its own condition (zones-stochastic does). This keeps the
  // condition out of the URL entirely, so the link reveals nothing to the
  // participant, and it does not consume an index from the DataPipe counter.
  if(V.forceCondition && !DEV.cond){
    console.info('[variant] '+VARIANT_KEY+' pins condition: '+V.forceCondition);
    initSession(V.forceCondition, false);
    jsPsych.run(timeline);
    return;
  }
  if(DEV.cond){
    console.info('[dev] forced condition: '+DEV.cond+(DEV.quick?' (quick mode)':''));
    initSession(DEV.cond, false);
    jsPsych.run(timeline);
    return;
  }
  if(!BT_CONFIG.TESTING){
    const cond = await assignCondition();
    initSession(cond, false);
  }
  jsPsych.run(timeline);
}
if(DEV.on){
  window.addEventListener('DOMContentLoaded', function(){
    const b = document.createElement('div');
    b.textContent = 'DEV RUN — ' +
      (DEV.cond ? 'condition forced to ' + DEV.cond : 'condition assigned normally') +
      (DEV.quick ? ' · quick mode (no mic gate, no practice)' : '') +
      ' · data tagged dev_run and filed under DEV_';
    b.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#c0392b;'+
      'color:#fff;font:600 13px system-ui,sans-serif;padding:7px 12px;text-align:center;'+
      'letter-spacing:.3px;';
    document.body.appendChild(b);
    document.documentElement.style.scrollPaddingTop = '34px';
  });
}

// TEST BUILD: a small label pinned to the bottom so it is always clear which
// version is running (bottom, so it never covers the ghost readout).
window.addEventListener('DOMContentLoaded', function(){
  const b=document.createElement('div');
  b.textContent='TEST BUILD - '+testSummary().map(r=>r[1]).join(' · ');
  b.style.cssText='position:fixed;bottom:0;left:0;right:0;z-index:99998;background:#12240f;color:#fff;'+
    'font:600 12px system-ui,sans-serif;padding:5px 10px;text-align:center;opacity:.85;pointer-events:none;';
  document.body.appendChild(b);
});

startExperiment();
