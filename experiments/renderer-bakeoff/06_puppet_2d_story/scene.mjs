/**
 * RotNot 5th Engine Demo: Deterministic 2D Puppet Storytelling (`puppet-2d`)
 * Story: "The Spotlight Effect" (Gilovich et al., 2000) — Non-mathematical psychology storytelling!
 *
 * Demonstrates:
 * - Two consistent EditorialPuppet characters grounded strictly on floorY (`supportedY`)
 * - 2-bone analytic IK (`outsideElbow`) + non-overlapping beat-synced gestures (`buildGestureTrack`)
 * - Grounded walk cycle + animated storytelling props (coffee stain, golden spotlight beam, 50% vs 23% gauge)
 * - Hard safe-area typography QA gates (`drawHeader`, `drawBottomHUD`)
 */

export function createScene({ timings, width, height, engine }) {
  const {
    EditorialPuppet,
    buildGestureTrack,
    drawEditorialBackground,
    drawHeader,
    drawBottomHUD,
    roundRectPath,
    drawSafeSingleLine,
    smoothstep,
    mix,
    beatById,
    isSpeakingAt,
    creditText,
  } = engine;

  const b1 = beatById("entry");
  const b2 = beatById("spotlight");
  const b3 = beatById("reality");
  const b4 = beatById("takeaway");

  // Character 1: Maya (walking into a room feeling overly self-conscious)
  const maya = new EditorialPuppet({
    name: "maya",
    scale: 1.12,
    glasses: true,
    palette: {
      skin: "#F3D2B3",
      jacket: "#2E4765",
      shirt: "#F4EFE6",
      pants: "#1B2130",
      hair: "#1A1C24",
      accent: "#E5C07B",
    },
  });

  // Character 2: Sam (bystander completely absorbed in their own thoughts)
  const sam = new EditorialPuppet({
    name: "sam",
    scale: 1.08,
    glasses: false,
    palette: {
      skin: "#E2B48D",
      jacket: "#3D3248",
      shirt: "#E6E1D8",
      pants: "#1D202A",
      hair: "#231B18",
      accent: "#7BC494",
    },
  });

  const mayaGestures = buildGestureTrack({
    beats: timings.beats,
    rest: { left: [-78, -14], right: [78, -14], leftPose: "open", rightPose: "open", expression: "neutral", lean: 0 },
    cues: [
      {
        beat: "entry",
        offset: 1.0,
        right: [152, -162],
        rightPose: "point",
        expression: "concerned",
        lean: 0.1,
        hold: 1.2,
        meaning: "notice_awkward_shirt",
      },
      {
        beat: "spotlight",
        offset: 0.5,
        left: [-138, -212],
        right: [138, -212],
        leftPose: "palm",
        rightPose: "palm",
        expression: "surprised",
        lean: -0.08,
        hold: 1.8,
        meaning: "feel_everyone_staring",
      },
      {
        beat: "reality",
        offset: 0.8,
        right: [172, -146],
        rightPose: "point",
        expression: "thinking",
        lean: 0.08,
        hold: 1.5,
        meaning: "point_at_sam",
      },
      {
        beat: "takeaway",
        offset: 0.6,
        left: [-122, -165],
        right: [142, -205],
        leftPose: "open",
        rightPose: "palm",
        expression: "happy",
        lean: 0.0,
        hold: 2.0,
        meaning: "relaxed_confidence",
      },
    ],
  });

  const samGestures = buildGestureTrack({
    beats: timings.beats,
    rest: { left: [-76, -14], right: [76, -14], leftPose: "open", rightPose: "open", expression: "neutral", lean: 0 },
    cues: [
      {
        beat: "reality",
        offset: 0.5,
        left: [-112, -172],
        leftPose: "fist",
        expression: "thinking",
        lean: -0.08,
        hold: 2.2,
        meaning: "thinking_about_own_day",
      },
      {
        beat: "takeaway",
        offset: 0.9,
        left: [-132, -215],
        leftPose: "palm",
        expression: "happy",
        lean: -0.05,
        hold: 1.8,
        meaning: "friendly_wave",
      },
    ],
  });

  const FLOOR_Y = 1450;

  return (ctx, sec) => {
    drawEditorialBackground(ctx, width, height, { theme: "charcoal" });

    const pWalk = smoothstep((sec - b1.start_sec) / 2.2);
    const pSpot = smoothstep((sec - b2.start_sec) / 0.8) * (1 - smoothstep((sec - b3.start_sec) / 0.7));
    const pReality = smoothstep((sec - b3.start_sec) / 0.8);
    const pTakeaway = smoothstep((sec - b4.start_sec) / 0.8);

    // Subtle grounded floor horizon line
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(64, FLOOR_Y);
    ctx.lineTo(1016, FLOOR_Y);
    ctx.stroke();
    ctx.restore();

    // Spotlight cone prop (Beat 2: golden exaggerated beam dropping cleanly from upper card onto Maya)
    if (pSpot > 0.02) {
      ctx.save();
      const grad = ctx.createLinearGradient(340, 665, 340, FLOOR_Y);
      grad.addColorStop(0, `rgba(245, 184, 65, ${(0.34 * pSpot).toFixed(3)})`);
      grad.addColorStop(1, `rgba(245, 184, 65, ${(0.05 * pSpot).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(265, 665);
      ctx.lineTo(415, 665);
      ctx.lineTo(540, FLOOR_Y);
      ctx.lineTo(140, FLOOR_Y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Visual Comparison Prop Card (Upper Stage: Y=340..720, zero overlap with characters!)
    ctx.save();
    roundRectPath(ctx, 84, 345, 912, 320, 24);
    ctx.fillStyle = "rgba(19, 23, 34, 0.92)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.13)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    if (sec < b2.start_sec) {
      drawSafeSingleLine(ctx, "CORNELL EXPERIMENT · EMBARRASSING T-SHIRT", 540, 405, {
        font: "700 20px Menlo, Monaco, monospace",
        color: "#94A3B8",
        maxWidth: 850,
      });
      drawSafeSingleLine(ctx, "You walk in wearing an awkward shirt.", 540, 488, {
        font: '700 36px -apple-system, "Helvetica Neue", Arial, sans-serif',
        color: "#F5F5F7",
        maxWidth: 860,
      });
      drawSafeSingleLine(ctx, "How many people in the room actually notice?", 540, 566, {
        font: '500 28px -apple-system, "Helvetica Neue", Arial, sans-serif',
        color: "#E5C07B",
        maxWidth: 860,
      });
    } else if (sec < b3.start_sec) {
      drawSafeSingleLine(ctx, "WHAT YOUR BRAIN PREDICTS", 540, 400, {
        font: "700 20px Menlo, Monaco, monospace",
        color: "#F5B841",
        maxWidth: 850,
      });
      drawSafeSingleLine(ctx, "50% of the room is staring", 540, 480, {
        font: '800 44px -apple-system, "Helvetica Neue", Arial, sans-serif',
        color: "#FCD34D",
        maxWidth: 860,
      });
      // Animated meter bar filling to 50%
      const barW = 740;
      const fillW = barW * 0.5 * smoothstep((sec - b2.start_sec) / 1.0);
      roundRectPath(ctx, 170, 552, barW, 34, 17);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fill();
      roundRectPath(ctx, 170, 552, Math.max(24, fillW), 34, 17);
      ctx.fillStyle = "#F5B841";
      ctx.fill();
    } else {
      // Side-by-side Reality vs Prediction bars (Beat 3 & Beat 4)
      drawSafeSingleLine(ctx, "GILOVICH ET AL. (2000) · ACTUAL MEASUREMENT", 540, 396, {
        font: "700 20px Menlo, Monaco, monospace",
        color: "#7BC494",
        maxWidth: 850,
      });

      const rProg = smoothstep((sec - b3.start_sec) / 1.1);
      // Predicted row
      drawSafeSingleLine(ctx, "Predicted: 50%", 250, 472, {
        font: "700 24px Menlo, Monaco, monospace",
        color: "#F5B841",
        maxWidth: 300,
      });
      roundRectPath(ctx, 410, 456, 520, 30, 15);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fill();
      roundRectPath(ctx, 410, 456, 520 * 0.5, 30, 15);
      ctx.fillStyle = "rgba(245, 184, 65, 0.55)";
      ctx.fill();

      // Actual row
      drawSafeSingleLine(ctx, "Actual: 23%", 250, 548, {
        font: "700 24px Menlo, Monaco, monospace",
        color: "#7BC494",
        maxWidth: 300,
      });
      roundRectPath(ctx, 410, 532, 520, 30, 15);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fill();
      roundRectPath(ctx, 410, 532, Math.max(20, 520 * 0.23 * rProg), 30, 15);
      ctx.fillStyle = "#7BC494";
      ctx.fill();

      drawSafeSingleLine(
        ctx,
        pTakeaway > 0.3 ? "Everyone else is busy starring in their own movie." : "Less than half as many people noticed.",
        540,
        620,
        {
          font: '600 25px -apple-system, "Helvetica Neue", Arial, sans-serif',
          color: "#E2E8F0",
          maxWidth: 860,
        }
      );
    }

    // Thought bubble cleanly ABOVE Sam's head during Beat 3 ("Did I lock my door?")
    if (pReality > 0.15 && pTakeaway < 0.7) {
      const alpha = pReality * (1 - pTakeaway * 0.85);
      ctx.save();
      ctx.globalAlpha = alpha;
      roundRectPath(ctx, 565, 700, 420, 82, 22);
      ctx.fillStyle = "rgba(28, 33, 48, 0.96)";
      ctx.fill();
      ctx.strokeStyle = "rgba(123, 196, 148, 0.55)";
      ctx.lineWidth = 2;
      ctx.stroke();
      // Little thought-bubble trailing circles pointing cleanly to Sam's head
      ctx.fillStyle = "rgba(123, 196, 148, 0.7)";
      ctx.beginPath();
      ctx.arc(765, 800, 7, 0, Math.PI * 2);
      ctx.arc(760, 820, 4.5, 0, Math.PI * 2);
      ctx.fill();
      drawSafeSingleLine(ctx, '"Wait... did I lock my door?"', 775, 741, {
        font: '600 24px -apple-system, "Helvetica Neue", Arial, sans-serif',
        color: "#A7F3D0",
        maxWidth: 380,
      });
      ctx.restore();
    }

    // Grounded Character 1: Maya walks in from left (x: 160 -> 340) on Beat 1, then stays grounded
    const mayaX = mix(175, 340, pWalk);
    const mayaWalkPhase = pWalk < 0.99 ? pWalk * Math.PI * 5 : 0;
    maya.draw(ctx, {
      x: mayaX,
      floorY: FLOOR_Y,
      sec,
      pose: mayaGestures.poseAt(sec),
      walkPhase: mayaWalkPhase,
      facing: 1,
      isSpeaking: isSpeakingAt(sec),
    });

    // Grounded Character 2: Sam stands on the right (x: 760)
    sam.draw(ctx, {
      x: 760,
      floorY: FLOOR_Y,
      sec,
      pose: samGestures.poseAt(sec),
      walkPhase: 0,
      facing: -1,
      isSpeaking: false,
    });

    // Beat-specific phase banner + caption HUD + mandatory source credit
    let phase = "1. The Awkward Entrance";
    let phaseColor = "#E5C07B";
    let caption = "You walk into a room certain everyone noticed your mistake.";
    if (sec >= b4.start_sec) {
      phase = "4. Freedom From Overthinking";
      phaseColor = "#7BC494";
      caption = "Remember the Spotlight Effect—people notice half as much as you fear.";
    } else if (sec >= b3.start_sec) {
      phase = "3. The Reality Check (23% vs 50%)";
      phaseColor = "#7BC494";
      caption = "In reality, everyone else is busy worrying about their own day.";
    } else if (sec >= b2.start_sec) {
      phase = "2. The Imaginary Spotlight";
      phaseColor = "#F5B841";
      caption = "Your brain puts a giant spotlight on you—predicting 50% stared.";
    }

    drawHeader(ctx, {
      title: "The Spotlight Effect",
      pill: "PUPPET 2D · EDITORIAL STORYTELLING",
      phase,
      phaseColor,
    });
    drawBottomHUD(ctx, {
      caption,
      credit: creditText || "Gilovich, Medvec & Savitsky (2000) · Journal of Personality & Social Psychology",
    });
  };
}
