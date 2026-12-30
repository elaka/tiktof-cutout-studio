/* 2026 3-Second Retention Hook Grader & Pattern-Interrupt Rewriter */
(function (global) {
  "use strict";

  const POWER_TRIGGERS = [
    "stop", "wait", "never", "nobody", "secret", "pov", "why", "how",
    "mistake", "free", "steal", "watch", "proof", "seconds", "free", "banned", "real"
  ];
  const WEAK_OPENERS = ["hey guys", "welcome back", "in this video", "today i want to", "hello everyone", "hi my name"];

  const INTERRUPTS = [
    {
      id: "upside_down",
      name: "0.25s Upside-Down Flash Frame",
      lift: "+2.8x 3s Hold",
      template: (topic) => `WAIT — why is this upside down? Because you need to see ${topic} in 3 seconds.`,
      beats: (topic) => ["UPSIDE DOWN?", "YOU STOPPED.", topic.toUpperCase().slice(0, 22), "STEAL THIS RIG"]
    },
    {
      id: "contrarian_slam",
      name: "Contrarian Red-Banner Slam",
      lift: "+36% Opening Retention",
      template: (topic) => `Stop doing ${topic} the slow way — this 1-tap trick beats paid apps in 3 seconds.`,
      beats: (topic) => ["STOP DOING THIS", topic.toUpperCase().slice(0, 22), "1-TAP FREE RIG", "WATCH THE DROP"]
    },
    {
      id: "proof_first",
      name: "Proof-First Result Flash",
      lift: "+32% Completion Rate",
      template: (topic) => `I turned 1 raw clip into ${topic} in 3 seconds — here is the exact free code.`,
      beats: (topic) => ["1 RAW CLIP IN", topic.toUpperCase().slice(0, 22), "3 SECONDS FLAT", "CODE IN BIO"]
    },
    {
      id: "curiosity_gap",
      name: "Curiosity Void + Beat Silence",
      lift: "+51% Shares",
      template: (topic) => `Nobody talks about the hidden rule behind ${topic} — wait for the beat drop.`,
      beats: (topic) => ["NOBODY TELLS YOU", topic.toUpperCase().slice(0, 22), "WAIT FOR IT...", "BOOM — LOOP IT"]
    },
    {
      id: "reverse_rewind",
      name: "90s Tape Rewind Hook",
      lift: "+44% Replays",
      template: (topic) => `Rewind 3 seconds — how did ${topic} just happen with zero watermark?`,
      beats: (topic) => ["REWIND 3 SEC", topic.toUpperCase().slice(0, 22), "ZERO WATERMARK", "DROP YOUR CLIP"]
    },
    {
      id: "direct_callout",
      name: "Hyper-Specific Niche Callout",
      lift: "+62% Saves",
      template: (topic) => `If you edit ${topic} on your phone, delete your paid subscription right now.`,
      beats: (topic) => ["PHONE EDITORS", topic.toUpperCase().slice(0, 22), "CANCEL SUBS", "142 KB STUDIO"]
    }
  ];

  function grade(rawHook) {
    const text = String(rawHook || "").trim();
    const lower = text.toLowerCase();
    const words = text.split(/\s+/).filter(Boolean);
    const wordCount = words.length;

    let velocity = 92;
    if (wordCount === 0) velocity = 0;
    else if (wordCount > 16) velocity = Math.max(25, 92 - (wordCount - 16) * 6);
    else if (wordCount < 4) velocity = 62;

    const hitTriggers = POWER_TRIGGERS.filter((w) => lower.includes(w));
    const hasWeak = WEAK_OPENERS.some((w) => lower.startsWith(w));
    const hasNumber = /\d/.test(text);
    const hasQuestionOrBang = /[?!—]/.test(text);

    const curiosity = Math.min(100, 35 + hitTriggers.length * 18 + (hasQuestionOrBang ? 18 : 0) - (hasWeak ? 35 : 0));
    const interrupt = Math.min(100, 40 + (hasQuestionOrBang ? 25 : 0) + (lower.includes("wait") || lower.includes("stop") || lower.includes("rewind") ? 28 : 0) - (hasWeak ? 30 : 0));
    const specificity = Math.min(100, 42 + (hasNumber ? 30 : 0) + (wordCount >= 6 && wordCount <= 14 ? 22 : 0));
    const readability = Math.min(100, wordCount ? Math.max(35, 100 - Math.max(0, (text.length / wordCount - 5.5) * 14)) : 0);

    const score = Math.max(0, Math.min(99, Math.round(
      velocity * 0.24 + curiosity * 0.26 + interrupt * 0.24 + specificity * 0.16 + readability * 0.10
    )));

    const predictedHoldPct = Math.round(48 + (score / 100) * 41); // 48% .. 89%
    const viewMultiplier = Number((1 + Math.max(0, (predictedHoldPct - 58) / 27) * 1.8).toFixed(2));

    const diagnostics = [];
    if (hasWeak) diagnostics.push("Kill filler opener ('hey guys' / 'in this video') — loses 40% of viewers in 1.2s.");
    if (wordCount > 14) diagnostics.push(`Too wordy (${wordCount} words) — trim to <= 12 words so captions land under 2.8s.`);
    if (!hasNumber) diagnostics.push("Add a concrete number ('3 seconds', '142 KB', '2.8x') to boost proof-first credibility.");
    if (!hasQuestionOrBang) diagnostics.push("Add a sharp punctuation break (?, !, —) to cue the beat-slam visual cut.");
    if (diagnostics.length === 0) diagnostics.push("Elite 3-second scroll-stopper: fast word cadence, curiosity gap, and visual beat cue locked.");

    return {
      score,
      gradeLetter: score >= 88 ? "S" : score >= 76 ? "A" : score >= 62 ? "B" : "C",
      predictedHoldPct,
      viewMultiplier,
      wordCount,
      estSeconds: Number((wordCount / 3.8).toFixed(1)),
      pillars: { velocity, curiosity, interrupt, specificity, readability: Math.round(readability) },
      diagnostics
    };
  }

  function rewrite(topic, interruptId) {
    const clean = String(topic || "viral TikTok cutouts").trim().replace(/[.!?]+$/, "");
    const item = INTERRUPTS.find((i) => i.id === interruptId) || INTERRUPTS[0];
    const rewritten = item.template(clean);
    return {
      interrupt: item,
      rewritten,
      beats: item.beats(clean),
      graded: grade(rewritten)
    };
  }

  global.HookGrader = { INTERRUPTS, grade, rewrite };
})(window);
