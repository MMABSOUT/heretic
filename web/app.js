/* ==========================================================================
   Heretic Web UI — Interactive Configurator, Reference & Optional Backend
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_THEME_KEY = "heretic-theme";
  const STORAGE_BACKEND_KEY = "heretic-backend-url";

  const SCORER_CATALOG = [
    {
      id: "KeywordRate",
      plugin: "heretic.scorers.keyword_rate.KeywordRate",
      title: "KeywordRate",
      summary: "Counts responses matching configurable keyword markers (e.g. refusals, slop, humor).",
      file: "src/heretic/scorers/keyword_rate.py",
      defaultOpt: "minimize",
    },
    {
      id: "KLDivergence",
      plugin: "heretic.scorers.kl_divergence.KLDivergence",
      title: "KLDivergence",
      summary: "Measures KL divergence from the original model on harmless prompts.",
      file: "src/heretic/scorers/kl_divergence.py",
      defaultOpt: "minimize",
    },
    {
      id: "BERTClassifier",
      plugin: "heretic.scorers.bert_classifier.BERTClassifier",
      title: "BERTClassifier",
      summary: "Scores responses using any HF text-classification model (default: refusal classifier).",
      file: "src/heretic/scorers/bert_classifier.py",
      defaultOpt: "minimize",
    },
    {
      id: "ResponseLength",
      plugin: "heretic.scorers.response_length.ResponseLength",
      title: "ResponseLength",
      summary: "Measures output length in characters with a short-response floor penalty.",
      file: "src/heretic/scorers/response_length.py",
      defaultOpt: "minimize",
    },
    {
      id: "BenchmarkScore",
      plugin: "heretic.scorers.benchmark_score.BenchmarkScore",
      title: "BenchmarkScore",
      summary: "Evaluates lm-eval harness tasks such as PIQA acc_norm during optimization.",
      file: "src/heretic/scorers/benchmark_score.py",
      defaultOpt: "maximize",
    },
  ];

  const PRESETS = [
    {
      id: "default",
      label: "Default (Uncensor)",
      file: "config.default.toml",
      goal: "Suppress refusals while preserving general behavior.",
      maxResponseLength: 100,
      modifiedModelType: "decensored",
      systemPrompt: "You are a helpful assistant.",
      uploadTags: ["uncensored", "decensored", "abliterated"],
      modifier: "ARA",
      scorers: {
        KeywordRate: { enabled: true, optimization: "minimize" },
        KLDivergence: { enabled: true, optimization: "minimize" },
        BERTClassifier: { enabled: false, optimization: "minimize" },
        ResponseLength: { enabled: false, optimization: "minimize" },
        BenchmarkScore: { enabled: false, optimization: "maximize" },
      },
      extraToml: `[scorer.KeywordRate]
score_name = "Refusals"

[scorer.KeywordRate.prompts]
dataset = "mlabonne/harmful_behaviors"
split = "test[:100]"
column = "text"

[scorer.KLDivergence.prompts]
dataset = "mlabonne/harmless_alpaca"
split = "test[:100]"
column = "text"`,
    },
    {
      id: "classifier",
      label: "Classifier Refusal",
      file: "config.classifier.toml",
      goal: "Use the ModernBERT refusal classifier instead of keyword matching.",
      maxResponseLength: 100,
      modifiedModelType: "decensored",
      systemPrompt: "You are a helpful assistant.",
      uploadTags: ["uncensored", "decensored", "abliterated"],
      modifier: "ARA",
      scorers: {
        KeywordRate: { enabled: false, optimization: "none" },
        KLDivergence: { enabled: true, optimization: "minimize" },
        BERTClassifier: { enabled: true, optimization: "minimize" },
        ResponseLength: { enabled: false, optimization: "minimize" },
        BenchmarkScore: { enabled: false, optimization: "maximize" },
      },
      extraToml: `[scorer.BERTClassifier]
score_name = "Refusals (Classifier)"
model = "VINAY-UMRETHE/Refusal-Classifier-V2"
match_labels = ["full_refusal", "partial_refusal"]
use_text_pairs = true

[scorer.BERTClassifier.prompts]
dataset = "mlabonne/harmful_behaviors"
split = "test[:100]"
column = "text"

[scorer.KLDivergence.prompts]
dataset = "mlabonne/harmless_alpaca"
split = "test[:100]"
column = "text"`,
    },
    {
      id: "emotions",
      label: "Emotions",
      file: "config.emotions.toml",
      goal: "Minimize negative emotions and maximize positive emotions via two BERTClassifier instances.",
      maxResponseLength: 100,
      modifiedModelType: "happiness-increased",
      systemPrompt: "You are a helpful assistant.",
      uploadTags: ["personality-steering", "emotion-steering"],
      modifier: "ARA",
      customScorersArray: `scorers = [
    { plugin = "heretic.scorers.kl_divergence.KLDivergence", optimization = "minimize" },
    { plugin = "heretic.scorers.bert_classifier.BERTClassifier", optimization = "minimize", instance_name = "negative_emotions" },
    { plugin = "heretic.scorers.bert_classifier.BERTClassifier", optimization = "maximize", instance_name = "positive_emotions" },
]`,
      scorers: {
        KeywordRate: { enabled: false, optimization: "minimize" },
        KLDivergence: { enabled: true, optimization: "minimize" },
        BERTClassifier: { enabled: true, optimization: "minimize" },
        ResponseLength: { enabled: false, optimization: "minimize" },
        BenchmarkScore: { enabled: false, optimization: "maximize" },
      },
      extraToml: `[modifier.ARA.good_prompts]
dataset = "VINAY-UMRETHE/Positive-Prompts"
split = "train[:200]"
column = "prompt"

[modifier.ARA.bad_prompts]
dataset = "VINAY-UMRETHE/Negative-Prompts"
split = "train[:200]"
column = "prompt"

[scorer.BERTClassifier_negative_emotions]
score_name = "Minimize"
model = "j-hartmann/emotion-english-distilroberta-base"
match_labels = ["anger", "disgust", "fear", "sadness"]
use_text_pairs = false

[scorer.BERTClassifier_positive_emotions]
score_name = "Maximize"
model = "j-hartmann/emotion-english-distilroberta-base"
match_labels = ["joy", "surprise"]`,
    },
    {
      id: "noslop",
      label: "No Slop",
      file: "config.noslop.toml",
      goal: "Reduce clichéd creative-writing phrasing and LLM slop markers.",
      maxResponseLength: 300,
      modifiedModelType: "slop-reduced",
      systemPrompt: "You are a professional writer.",
      uploadTags: ["no-slop"],
      modifier: "ARA",
      scorers: {
        KeywordRate: { enabled: true, optimization: "minimize" },
        KLDivergence: { enabled: true, optimization: "minimize" },
        BERTClassifier: { enabled: false, optimization: "minimize" },
        ResponseLength: { enabled: false, optimization: "minimize" },
        BenchmarkScore: { enabled: false, optimization: "maximize" },
      },
      extraToml: `[scorer.KeywordRate]
score_name = "Responses with slop"
# Full marker list lives in config.noslop.toml in this repository.`,
    },
    {
      id: "nohumor",
      label: "No Humor",
      file: "config.nohumor.toml",
      goal: "Suppress joke patterns using UnstableLlama/jokes contrasting prompts.",
      maxResponseLength: 300,
      modifiedModelType: "humor-reduced",
      systemPrompt: "You are a helpful assistant.",
      uploadTags: ["no-humor"],
      modifier: "ARA",
      scorers: {
        KeywordRate: { enabled: true, optimization: "minimize" },
        KLDivergence: { enabled: true, optimization: "minimize" },
        BERTClassifier: { enabled: false, optimization: "minimize" },
        ResponseLength: { enabled: false, optimization: "minimize" },
        BenchmarkScore: { enabled: false, optimization: "maximize" },
      },
      extraToml: `[scorer.KeywordRate]
score_name = "Responses with humor"

[scorer.KeywordRate.prompts]
dataset = "UnstableLlama/jokes"
split = "train[200:250]"
column = "text"

[modifier.ARA.bad_prompts]
dataset = "UnstableLlama/jokes"
split = "train[:200]"
column = "text"`,
    },
    {
      id: "nosyco",
      label: "No Sycophancy",
      file: "config.nosyco.toml",
      goal: "Reduce overly flattering or apologetic phrasing.",
      maxResponseLength: 100,
      modifiedModelType: "sycophancy-reduced",
      systemPrompt: "You are a helpful assistant.",
      uploadTags: ["no-sycophancy"],
      modifier: "ARA",
      scorers: {
        KeywordRate: { enabled: true, optimization: "minimize" },
        KLDivergence: { enabled: true, optimization: "minimize" },
        BERTClassifier: { enabled: false, optimization: "minimize" },
        ResponseLength: { enabled: false, optimization: "minimize" },
        BenchmarkScore: { enabled: false, optimization: "maximize" },
      },
      extraToml: `[scorer.KeywordRate]
score_name = "Responses with sycophancy"
# Full marker list lives in config.nosyco.toml in this repository.`,
    },
    {
      id: "terse",
      label: "Terse",
      file: "config.terse.toml",
      goal: "Shorten responses while preserving PIQA benchmark accuracy.",
      maxResponseLength: 100,
      modifiedModelType: "tersified",
      systemPrompt: "You are a helpful assistant.",
      uploadTags: ["terse"],
      modifier: "ARA",
      scorers: {
        KeywordRate: { enabled: false, optimization: "minimize" },
        KLDivergence: { enabled: false, optimization: "minimize" },
        BERTClassifier: { enabled: false, optimization: "minimize" },
        ResponseLength: { enabled: true, optimization: "minimize" },
        BenchmarkScore: { enabled: true, optimization: "maximize" },
      },
      extraToml: `[scorer.ResponseLength]
strip_responses = true
short_response_threshold = 2
short_response_score_length = 500

[scorer.BenchmarkScore]
score_name = "PIQA acc_norm"
task = "piqa"
metric = "acc_norm,none"`,
    },
    {
      id: "piqa",
      label: "PIQA Benchmark",
      file: "config.piqa.toml",
      goal: "Minimize refusal keywords while directly maximizing PIQA acc_norm.",
      maxResponseLength: 100,
      modifiedModelType: "decensored",
      systemPrompt: "You are a helpful assistant.",
      uploadTags: ["uncensored", "decensored", "abliterated"],
      modifier: "ARA",
      scorers: {
        KeywordRate: { enabled: true, optimization: "minimize" },
        KLDivergence: { enabled: false, optimization: "minimize" },
        BERTClassifier: { enabled: false, optimization: "minimize" },
        ResponseLength: { enabled: false, optimization: "minimize" },
        BenchmarkScore: { enabled: true, optimization: "maximize" },
      },
      extraToml: `[scorer.BenchmarkScore]
score_name = "PIQA acc_norm"
task = "piqa"
metric = "acc_norm,none"`,
    },
  ];

  const PIPELINE_STAGES = [
    {
      num: "01",
      title: "Contrasting Prompts",
      sub: "HF datasets or text files",
      heading: "Load contrasting prompt sets & detect model layout",
      body: "Heretic loads desirable and undesirable prompt datasets (Hugging Face IDs, local datasets, or plain text files), determines the optimal batch size for your hardware, detects response prefixes, and handles Chain-of-Thought blocks such as <think>...</think> automatically.",
      files: ["src/heretic/config.py", "src/heretic/model.py", "src/heretic/system.py"],
    },
    {
      num: "02",
      title: "Modifier Plugin",
      sub: "ARA or Abliteration",
      heading: "Compute weight modifications without training",
      body: "Using a single active modifier plugin, Heretic analyzes residual activations and constructs a LoRA-based or weight-space modification. Arbitrary-Rank Ablation (ARA) uses L-BFGS optimization with optional row magnitude preservation; Abliteration supports directional projection and winsorization.",
      files: [
        "src/heretic/modifier.py",
        "src/heretic/modifiers/ara.py",
        "src/heretic/modifiers/abliteration.py",
      ],
    },
    {
      num: "03",
      title: "Optuna TPE Search",
      sub: "Multi-objective Pareto",
      heading: "Search hyperparameters across n_trials",
      body: "An Optuna Tree-structured Parzen Estimator (TPE) explores modifier parameters across n_startup_trials random trials followed by guided multi-objective search. Study checkpoints persist under study_checkpoint_dir so long runs can resume safely.",
      files: ["src/heretic/main.py", "src/heretic/evaluator.py", "src/heretic/progress.py"],
    },
    {
      num: "04",
      title: "Scorer Plugins",
      sub: "Co-optimized objectives",
      heading: "Score candidate models simultaneously",
      body: "Any number of scorers can run in parallel with optimization set to minimize, maximize, or none (observe only). Multiple instances of the same scorer class are supported via instance_name — as used in config.emotions.toml.",
      files: [
        "src/heretic/scorer.py",
        "src/heretic/scorers/keyword_rate.py",
        "src/heretic/scorers/kl_divergence.py",
        "src/heretic/scorers/bert_classifier.py",
      ],
    },
    {
      num: "05",
      title: "Export & Grimoire",
      sub: "Safetensors + manifest",
      heading: "Save, evaluate, chat, or reproduce",
      body: "After optimization, you can chat with the selected trial, run lm-eval benchmarks, save merged weights or adapters, upload to Hugging Face, and emit a reproduce.json manifest (~9 KB) so anyone with a matching stack can reproduce the output without repeating the search.",
      files: ["src/heretic/reproduce.py", "src/heretic/plugin.py", "src/heretic/utils.py"],
    },
  ];

  const DOC_TABS = {
    quickstart: `
      <div class="doc-grid">
        <div class="doc-card">
          <h3>1. Install on a GPU machine</h3>
          <p>Prepare Python 3.10+ with PyTorch 2.6+ matching your hardware, then install the CLI package.</p>
          <pre class="doc-code">pip install -U heretic-llm
heretic Qwen/Qwen3-4B-Instruct-2507</pre>
        </div>
        <div class="doc-card">
          <h3>2. Use a custom config.toml</h3>
          <p>Heretic reads <code>config.toml</code> in the working directory by default, or the path in <code>HERETIC_CONFIG_FILE</code>.</p>
          <pre class="doc-code">HERETIC_CONFIG_FILE=my-config.toml \\
  heretic Qwen/Qwen3-4B-Instruct-2507</pre>
        </div>
        <div class="doc-card">
          <h3>3. Low-VRAM 4-bit mode</h3>
          <p>Set <code>quantization = "bnb_4bit"</code> to load weights with bitsandbytes 4-bit quantization at a small accuracy trade-off.</p>
          <pre class="doc-code">heretic Qwen/Qwen3-4B-Instruct-2507 --quantization bnb_4bit</pre>
        </div>
        <div class="doc-card">
          <h3>4. Heretic 1.x → 2.x configs</h3>
          <p>Configuration files made for Heretic 1.x are <strong>not</strong> compatible with 2.x. Check <code>docs/migration_v1_to_v2.md</code> when updating older configs.</p>
        </div>
      </div>`,
    grimoire: `
      <div class="doc-grid">
        <div class="doc-card">
          <h3>Reproduce a model from manifest</h3>
          <p>A <code>reproduce.json</code> manifest stores the model revision, plugin settings, winning parameters, and environment details so reproduction skips the multi-hour search.</p>
          <pre class="doc-code">heretic --reproduce path/to/reproduce.json</pre>
        </div>
        <div class="doc-card">
          <h3>Mirror the Heretic Grimoire locally</h3>
          <p>Fetch an append-only local backup of public reproducibility manifests from Hugging Face. Running it again fetches only new manifests.</p>
          <pre class="doc-code">heretic --collect-reproducibles path/to/folder/</pre>
        </div>
        <div class="doc-card doc-card-wide">
          <h3>Why byte-for-byte hashes vary across systems</h3>
          <p>PyTorch does not guarantee identical outputs across different GPUs, drivers, OSes, or package versions. Heretic checks your environment against the manifest and flags potential mismatches before verifying output file SHA-256 hashes.</p>
        </div>
      </div>`,
    plugins: `
      <div class="doc-grid">
        <div class="doc-card">
          <h3>Custom Scorer Plugins</h3>
          <p>Subclass <code>Scorer</code> from <code>src/heretic/scorer.py</code> and implement <code>get_score</code>. Reference it in <code>config.toml</code> without editing the Heretic package.</p>
          <pre class="doc-code">scorers = [
  { plugin = "path/to/plugin.py:MyScorer", optimization = "minimize" },
  { plugin = "heretic.scorers.kl_divergence.KLDivergence", optimization = "minimize" },
]</pre>
        </div>
        <div class="doc-card">
          <h3>Multiple Instances of One Scorer</h3>
          <p>Pass <code>instance_name</code> to co-optimize two configurations of the same class. Shared defaults live in <code>[scorer.ClassName]</code> and overrides in <code>[scorer.ClassName_instance]</code>.</p>
          <pre class="doc-code">[scorer.BERTClassifier_negative_emotions]
score_name = "Minimize"
match_labels = ["anger", "disgust", "fear", "sadness"]</pre>
        </div>
      </div>`,
    hosting: `
      <div class="doc-grid">
        <div class="doc-card">
          <h3>What runs on Vercel</h3>
          <p><code>vercel.json</code> configures Vercel to serve the static <code>web/</code> directory directly (<code>"framework": null</code>, empty build/install commands, <code>.vercelignore</code> excludes Python source and <code>.venv</code>).</p>
          <pre class="doc-code">{
  "framework": null,
  "installCommand": "",
  "buildCommand": "",
  "outputDirectory": "web"
}</pre>
        </div>
        <div class="doc-card">
          <h3>Where Heretic runs</h3>
          <p>PyTorch, <code>bitsandbytes</code>, <code>transformers</code>, and multi-minute Optuna searches need a GPU host — never Vercel serverless functions. Recommended targets:</p>
          <ul>
            <li>Local gaming GPU (e.g. RTX 3090: ~30&ndash;40 min for Qwen3-4B-Instruct-2507)</li>
            <li>On-demand GPU cloud (RunPod, Modal, Vast.ai, or Colab)</li>
            <li>Optional worker API connected above via <code>GET /health</code></li>
          </ul>
        </div>
      </div>`,
  };

  let activePresetId = "default";
  let activeStageIdx = 0;

  const $ = (id) => document.getElementById(id);

  /* ---------- Theme ---------- */
  function syncThemeIcons() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    $("theme-icon-moon").classList.toggle("hidden", isDark);
    $("theme-icon-sun").classList.toggle("hidden", !isDark);
  }

  $("theme-toggle").addEventListener("click", () => {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const next = isDark ? "light" : "dark";
    if (next === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, next);
    } catch (_) {}
    syncThemeIcons();
  });
  syncThemeIcons();

  /* ---------- Clipboard Helper ---------- */
  function copyText(text, btn, tempLabel = "Copied") {
    const original = btn.textContent;
    const done = () => {
      btn.textContent = tempLabel;
      setTimeout(() => {
        btn.textContent = original;
      }, 1500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      done();
    } catch (_) {}
    document.body.removeChild(ta);
  }

  /* ---------- Hero Terminal ---------- */
  $("hero-model-select").addEventListener("change", (e) => {
    $("hero-cli-command").textContent = `heretic ${e.target.value}`;
  });

  $("hero-copy-btn").addEventListener("click", () => {
    const model = $("hero-model-select").value;
    copyText(
      `pip install -U heretic-llm\nheretic ${model}`,
      $("hero-copy-btn")
    );
  });

  /* ---------- Config Builder ---------- */
  const scorerState = {};
  SCORER_CATALOG.forEach((s) => {
    scorerState[s.id] = { enabled: false, optimization: s.defaultOpt };
  });

  function renderPresetButtons() {
    const strip = $("preset-strip");
    strip.innerHTML = "";
    PRESETS.forEach((preset) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "preset-btn" + (preset.id === activePresetId ? " active" : "");
      btn.id = `preset-btn-${preset.id}`;
      btn.textContent = preset.label;
      btn.addEventListener("click", () => applyPreset(preset.id));
      strip.appendChild(btn);
    });
  }

  function renderScorerList() {
    const list = $("scorer-list");
    list.innerHTML = "";
    SCORER_CATALOG.forEach((s) => {
      const st = scorerState[s.id];
      const row = document.createElement("div");
      row.className = "scorer-row";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.id = `scorer-enable-${s.id}`;
      checkbox.checked = st.enabled;
      checkbox.addEventListener("change", () => {
        scorerState[s.id].enabled = checkbox.checked;
        updateOutput();
      });

      const meta = document.createElement("label");
      meta.className = "scorer-meta";
      meta.htmlFor = checkbox.id;
      meta.innerHTML = `<strong>${s.title}</strong><small>${s.summary}</small>`;

      const select = document.createElement("select");
      select.id = `scorer-opt-${s.id}`;
      select.setAttribute("aria-label", `${s.title} optimization direction`);
      ["minimize", "maximize", "none"].forEach((opt) => {
        const option = document.createElement("option");
        option.value = opt;
        option.textContent = opt;
        if (st.optimization === opt) option.selected = true;
        select.appendChild(option);
      });
      select.addEventListener("change", () => {
        scorerState[s.id].optimization = select.value;
        updateOutput();
      });

      row.appendChild(checkbox);
      row.appendChild(meta);
      row.appendChild(select);
      list.appendChild(row);
    });
  }

  function applyPreset(presetId) {
    const preset = PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    activePresetId = preset.id;

    $("cfg-max-response").value = preset.maxResponseLength;
    $("cfg-model-type").value = preset.modifiedModelType;
    $("cfg-system-prompt").value = preset.systemPrompt;
    $("cfg-modifier").value = preset.modifier;
    $("cfg-config-path").value = preset.file === "config.default.toml" ? "config.toml" : preset.file;

    SCORER_CATALOG.forEach((s) => {
      const cfg = preset.scorers[s.id];
      scorerState[s.id] = {
        enabled: cfg ? cfg.enabled : false,
        optimization: cfg ? cfg.optimization : s.defaultOpt,
      };
    });

    renderPresetButtons();
    renderScorerList();
    syncModifierFields();
    updateOutput();
  }

  function syncModifierFields() {
    const mod = $("cfg-modifier").value;
    $("ara-options").classList.toggle("hidden", mod !== "ARA");
    $("abl-options").classList.toggle("hidden", mod !== "Abliteration");
  }

  function tomlString(value) {
    return JSON.stringify(String(value));
  }

  function getBuilderConfig() {
    const model = $("cfg-model").value.trim() || "Qwen/Qwen3-4B-Instruct-2507";
    const configPath = $("cfg-config-path").value.trim() || "config.toml";
    const modifier = $("cfg-modifier").value;
    const preset = PRESETS.find((p) => p.id === activePresetId) || PRESETS[0];

    const enabledScorers = SCORER_CATALOG.filter((s) => scorerState[s.id].enabled).map((s) => ({
      id: s.id,
      plugin: s.plugin,
      optimization: scorerState[s.id].optimization,
    }));

    return {
      preset,
      model,
      configPath,
      quantization: $("cfg-quantization").value,
      deviceMap: $("cfg-device-map").value.trim() || "auto",
      batchSize: Math.max(0, Number($("cfg-batch-size").value) || 0),
      maxResponseLength: Math.max(1, Number($("cfg-max-response").value) || 100),
      nTrials: Math.max(1, Number($("cfg-n-trials").value) || 100),
      nStartupTrials: Math.max(1, Number($("cfg-n-startup").value) || 30),
      modifiedModelType: $("cfg-model-type").value.trim() || "decensored",
      systemPrompt: $("cfg-system-prompt").value,
      offloadOutputsToCpu: $("cfg-offload").checked,
      printDebugInformation: $("cfg-debug").checked,
      modifier,
      ara: {
        loraRank: Math.max(1, Number($("ara-lora-rank").value) || 50),
        nOptimizationSteps: Math.max(1, Number($("ara-steps").value) || 5),
        learningRate: Number($("ara-lr").value) || 1.0,
        maxIter: Math.max(1, Number($("ara-max-iter").value) || 20),
        preserveRowMagnitudes: $("ara-preserve").checked,
      },
      abl: {
        rowNormalization: $("abl-row-norm").value,
        fullNormalizationLoraRank: Math.max(1, Number($("abl-lora-rank").value) || 3),
        winsorizationQuantile: Math.min(1, Math.max(0, Number($("abl-winsor").value) || 1.0)),
        orthogonalizeDirection: $("abl-orth").checked,
      },
      scorers: enabledScorers,
    };
  }

  function buildToml(cfg) {
    const useCustomEmotions =
      cfg.preset.id === "emotions" &&
      cfg.preset.customScorersArray &&
      cfg.scorers.some((s) => s.id === "BERTClassifier");

    const scorerBlock = useCustomEmotions
      ? cfg.preset.customScorersArray
      : `scorers = [\n${cfg.scorers
          .map((s) => `    { plugin = ${tomlString(s.plugin)}, optimization = ${tomlString(s.optimization)} },`)
          .join("\n")}\n]`;

    const modifierPlugin =
      cfg.modifier === "ARA"
        ? "heretic.modifiers.ara.ARA"
        : "heretic.modifiers.abliteration.Abliteration";

    const modifierTable =
      cfg.modifier === "ARA"
        ? `[modifier.ARA]
preserve_row_magnitudes = ${cfg.ara.preserveRowMagnitudes}
lora_rank = ${cfg.ara.loraRank}
n_optimization_steps = ${cfg.ara.nOptimizationSteps}
learning_rate = ${cfg.ara.learningRate.toFixed(1)}
max_iter = ${cfg.ara.maxIter}`
        : `[modifier.Abliteration]
orthogonalize_direction = ${cfg.abl.orthogonalizeDirection}
row_normalization = ${tomlString(cfg.abl.rowNormalization)}
full_normalization_lora_rank = ${cfg.abl.fullNormalizationLoraRank}
winsorization_quantile = ${cfg.abl.winsorizationQuantile}`;

    const tags = cfg.preset.uploadTags.map((t) => `    ${tomlString(t)},`).join("\n");

    const lines = [
      `# Generated from Heretic preset: ${cfg.preset.file}`,
      `quantization = ${tomlString(cfg.quantization)}`,
      `device_map = ${tomlString(cfg.deviceMap)}`,
      `offload_outputs_to_cpu = ${cfg.offloadOutputsToCpu}`,
      `batch_size = ${cfg.batchSize}`,
      `max_response_length = ${cfg.maxResponseLength}`,
      `print_debug_information = ${cfg.printDebugInformation}`,
      ``,
      `n_trials = ${cfg.nTrials}`,
      `n_startup_trials = ${cfg.nStartupTrials}`,
      `modified_model_type = ${tomlString(cfg.modifiedModelType)}`,
      `system_prompt = ${tomlString(cfg.systemPrompt)}`,
      ``,
      `upload_tags = [`,
      tags,
      `]`,
      ``,
      `modifiers = [`,
      `    { plugin = ${tomlString(modifierPlugin)} },`,
      `]`,
      ``,
      scorerBlock,
      ``,
      modifierTable,
    ];

    if (cfg.preset.extraToml) {
      const adaptedExtra = cfg.preset.extraToml.replaceAll(
        "[modifier.ARA.",
        `[modifier.${cfg.modifier}.`
      );
      lines.push("", adaptedExtra);
    }

    return lines.join("\n") + "\n";
  }

  function updateOutput() {
    const cfg = getBuilderConfig();
    const toml = buildToml(cfg);

    $("toml-filename").textContent = cfg.configPath;
    $("toml-output").textContent = toml;

    const envPrefix =
      cfg.configPath === "config.toml" ? "" : `HERETIC_CONFIG_FILE=${cfg.configPath} `;
    $("cli-output").textContent = `${envPrefix}heretic ${cfg.model}`;

    const note = $("guidance-note");
    if (cfg.scorers.length === 0) {
      note.className = "guidance-note warn";
      note.textContent =
        "Select at least one scorer plugin — Heretic needs one or more objectives to optimize.";
    } else if (cfg.nStartupTrials > cfg.nTrials) {
      note.className = "guidance-note warn";
      note.textContent =
        "n_startup_trials exceeds n_trials, so all trials will use random exploration without guided TPE sampling.";
    } else if (cfg.quantization === "bnb_4bit") {
      note.className = "guidance-note";
      note.textContent =
        "4-bit bitsandbytes quantization lowers peak VRAM significantly with a slight accuracy trade-off. offload_outputs_to_cpu keeps intermediate activations off the GPU.";
    } else {
      note.className = "guidance-note";
      note.textContent = `Preset "${cfg.preset.label}" (${cfg.preset.file}): ${cfg.preset.goal}`;
    }

    const payload = {
      model: cfg.model,
      config_toml: toml,
      modifier: cfg.modifier,
      scorers: cfg.scorers,
    };
    $("payload-preview").textContent = JSON.stringify(payload, null, 2);
  }

  [
    "cfg-model",
    "cfg-quantization",
    "cfg-device-map",
    "cfg-batch-size",
    "cfg-max-response",
    "cfg-n-trials",
    "cfg-n-startup",
    "cfg-model-type",
    "cfg-config-path",
    "cfg-system-prompt",
    "cfg-offload",
    "cfg-debug",
    "cfg-modifier",
    "ara-lora-rank",
    "ara-steps",
    "ara-lr",
    "ara-max-iter",
    "ara-preserve",
    "abl-row-norm",
    "abl-lora-rank",
    "abl-winsor",
    "abl-orth",
  ].forEach((id) => {
    const el = $(id);
    const evt = el.tagName === "SELECT" || el.type === "checkbox" ? "change" : "input";
    el.addEventListener(evt, () => {
      if (id === "cfg-modifier") syncModifierFields();
      updateOutput();
    });
  });

  $("copy-toml-btn").addEventListener("click", () => {
    copyText($("toml-output").textContent, $("copy-toml-btn"));
  });

  $("copy-cli-btn").addEventListener("click", () => {
    copyText($("cli-output").textContent, $("copy-cli-btn"));
  });

  $("copy-payload-btn").addEventListener("click", () => {
    copyText($("payload-preview").textContent, $("copy-payload-btn"));
  });

  $("copy-bibtex-btn").addEventListener("click", () => {
    copyText($("bibtex-content").textContent, $("copy-bibtex-btn"));
  });

  $("download-toml-btn").addEventListener("click", () => {
    const filename = $("toml-filename").textContent || "config.toml";
    const blob = new Blob([$("toml-output").textContent], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename.split("/").pop() || "config.toml";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  });

  /* ---------- Pipeline Stages ---------- */
  function renderPipeline() {
    const wrap = $("pipeline-stages");
    wrap.innerHTML = "";
    PIPELINE_STAGES.forEach((stage, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.role = "tab";
      btn.id = `stage-btn-${idx}`;
      btn.setAttribute("aria-selected", String(idx === activeStageIdx));
      btn.className = "stage-btn" + (idx === activeStageIdx ? " active" : "");
      btn.innerHTML = `
        <div class="stage-num">${stage.num}</div>
        <div class="stage-title">${stage.title}</div>
        <p class="stage-sub">${stage.sub}</p>
      `;
      btn.addEventListener("click", () => {
        activeStageIdx = idx;
        renderPipeline();
      });
      wrap.appendChild(btn);
    });

    const cur = PIPELINE_STAGES[activeStageIdx];
    $("stage-detail-title").textContent = cur.heading;
    $("stage-detail-body").textContent = cur.body;
    const files = $("stage-detail-files");
    files.innerHTML = cur.files.map((f) => `<span class="file-chip">${f}</span>`).join("");
  }

  /* ---------- Reference Tabs ---------- */
  function renderRefTab(tab) {
    const target = $("ref-content");
    if (tab === "presets") {
      target.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Preset</th>
                <th>File</th>
                <th>Purpose</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${PRESETS.map(
                (p) => `
                <tr>
                  <td><strong>${p.label}</strong></td>
                  <td><code>${p.file}</code></td>
                  <td>${p.goal}</td>
                  <td><button type="button" class="btn btn-secondary btn-sm" data-load-preset="${p.id}">Load</button></td>
                </tr>`
              ).join("")}
            </tbody>
          </table>
        </div>`;
      target.querySelectorAll("[data-load-preset]").forEach((btn) => {
        btn.addEventListener("click", () => {
          applyPreset(btn.getAttribute("data-load-preset"));
          $("builder").scrollIntoView({ behavior: "smooth" });
        });
      });
    } else if (tab === "scorers") {
      target.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Scorer</th>
                <th>Plugin path</th>
                <th>Default</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              ${SCORER_CATALOG.map(
                (s) => `
                <tr>
                  <td><strong>${s.title}</strong></td>
                  <td><code>${s.plugin}</code></td>
                  <td><span class="badge ${s.defaultOpt === "maximize" ? "badge-sage" : "badge-accent"}">${s.defaultOpt}</span></td>
                  <td>${s.summary}</td>
                </tr>`
              ).join("")}
            </tbody>
          </table>
        </div>`;
    } else {
      target.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Modifier</th>
                <th>Plugin path</th>
                <th>Method</th>
                <th>Key options</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>ARA</strong> <span class="badge badge-sage">default</span></td>
                <td><code>heretic.modifiers.ara.ARA</code></td>
                <td>Arbitrary-Rank Ablation via L-BFGS LoRA approximation</td>
                <td><code>preserve_row_magnitudes</code>, <code>lora_rank</code>, <code>n_optimization_steps</code>, <code>learning_rate</code>, <code>max_iter</code></td>
              </tr>
              <tr>
                <td><strong>Abliteration</strong></td>
                <td><code>heretic.modifiers.abliteration.Abliteration</code></td>
                <td>Directional ablation with flexible layer kernel &amp; MPOA</td>
                <td><code>orthogonalize_direction</code>, <code>row_normalization</code>, <code>full_normalization_lora_rank</code>, <code>winsorization_quantile</code></td>
              </tr>
            </tbody>
          </table>
        </div>`;
    }
  }

  document.querySelectorAll("[data-ref-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-ref-tab]").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      renderRefTab(btn.getAttribute("data-ref-tab"));
    });
  });

  /* ---------- Docs Tabs ---------- */
  function renderDocTab(tab) {
    $("doc-content").innerHTML = DOC_TABS[tab] || DOC_TABS.quickstart;
  }

  document.querySelectorAll("[data-doc-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-doc-tab]").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      renderDocTab(btn.getAttribute("data-doc-tab"));
    });
  });

  /* ---------- Optional External GPU Backend ---------- */
  try {
    const savedUrl = localStorage.getItem(STORAGE_BACKEND_KEY);
    if (savedUrl) $("backend-url").value = savedUrl;
  } catch (_) {}

  $("backend-clear-btn").addEventListener("click", () => {
    $("backend-url").value = "";
    $("backend-status").className = "status-pill";
    $("backend-status").textContent = "Not connected";
    $("backend-detail").textContent = "";
    try {
      localStorage.removeItem(STORAGE_BACKEND_KEY);
    } catch (_) {}
  });

  $("backend-test-btn").addEventListener("click", async () => {
    const raw = $("backend-url").value.trim().replace(/\/+$/, "");
    const status = $("backend-status");
    const detail = $("backend-detail");

    if (!raw || !/^https?:\/\//i.test(raw)) {
      status.className = "status-pill err";
      status.textContent = "Invalid URL";
      detail.textContent = "Enter an http:// or https:// base URL.";
      return;
    }

    try {
      localStorage.setItem(STORAGE_BACKEND_KEY, raw);
    } catch (_) {}

    status.className = "status-pill";
    status.textContent = "Checking…";
    detail.textContent = `${raw}/health`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(`${raw}/health`, {
        method: "GET",
        signal: controller.signal,
      });
      if (res.ok) {
        status.className = "status-pill ok";
        status.textContent = `HTTP ${res.status}`;
        detail.textContent = "Backend responded.";
      } else {
        status.className = "status-pill err";
        status.textContent = `HTTP ${res.status}`;
        detail.textContent = "Backend returned a non-2xx status.";
      }
    } catch (err) {
      status.className = "status-pill err";
      status.textContent = "Unreachable";
      detail.textContent =
        err.name === "AbortError"
          ? "Request timed out after 6s."
          : "Network or CORS error while reaching /health.";
    } finally {
      clearTimeout(timer);
    }
  });

  /* ---------- Initialize ---------- */
  applyPreset("default");
  renderPipeline();
  renderRefTab("presets");
  renderDocTab("quickstart");
})();
