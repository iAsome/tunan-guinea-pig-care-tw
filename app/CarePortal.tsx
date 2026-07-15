"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  calculateVitaminC,
  classifyVitaminCProduct,
  estimateFoodNutrient,
  evaluateTriage,
} from "../lib/health";

type Source = { id: number; title: string; year: string; type: string; url: string; note: string };
type Triage = { id: string; level: string; title: string; detail: string };
type LifeStage = { title: string; summary: string; items: string[] };
type Food = { name: string; category: string; vitC: number; calcium: number; sugar: string; use: string; note: string };
type Disease = {
  id: string; name: string; synonyms: string[]; category: string; urgency: string; evidence: string;
  age: string; summary: string; signs: string[]; redFlags: string[]; safeNow: string[]; avoid: string[];
  diagnostics: string[]; treatment: string; sources: number[];
};
type Drug = { group: string; name: string; role: string; risk: string; access: string; owner: string; evidence: string };
type Herb = { name: string; evidence: string; finding: string; verdict: string };

export type Corpus = {
  meta: { name: string; version: string; lastReviewed: string; locale: string };
  triage: Triage[];
  lifeStages: Record<string, LifeStage>;
  foods: Food[];
  diseases: Disease[];
  drugs: Drug[];
  herbs: Herb[];
  sources: Source[];
};

type WeightRow = { id: string; date: string; weight: number; note: string };
type LibraryType = "disease" | "drug" | "herb" | "source";

const evidenceText: Record<string, string> = {
  A: "天竺鼠物種特異的高等級研究",
  B: "臨床研究、比較研究或病例系列",
  C: "獸醫手冊、專業章節或共識",
  D: "體外、跨物種外推或證據不足",
};
const urgencyText: Record<string, string> = {
  emergency: "立即急診", sameday: "同日評估", soon: "儘快就醫", routine: "例行追蹤",
};
const stageSources: Record<string, number[]> = {
  young: [1, 2], adult: [1, 2, 13], senior: [2, 4, 5], pregnant: [1, 2, 5, 13],
};

function Sources({ ids, map }: { ids: number[]; map: Map<number, Source> }) {
  return <span className="citations" aria-label="資料來源">{ids.map((id) => {
    const source = map.get(id);
    return source ? <a key={id} href={source.url} target="_blank" rel="noreferrer" title={source.title}>[{id}]</a> : null;
  })}</span>;
}

function Evidence({ level }: { level: string }) {
  return <span className={`evidence e-${level}`} title={evidenceText[level] ?? "未分級"}>證據 {level}</span>;
}

function ClaimList({ title, items, ids, map }: { title: string; items: string[]; ids: number[]; map: Map<number, Source> }) {
  return <div className="claim-list"><h4>{title}</h4><ul>{items.map((item) => <li key={item}>{item}</li>)}</ul><Sources ids={ids} map={map} /></div>;
}

const normalize = (value: string) => value.trim().toLocaleLowerCase("zh-Hant-TW");
const csvCell = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;

export default function CarePortal({ data }: { data: Corpus }) {
  const sourceMap = useMemo(() => new Map(data.sources.map((source) => [source.id, source])), [data.sources]);
  const [selected, setSelected] = useState<string[]>([]);
  const [rapid, setRapid] = useState(false);
  const [weak, setWeak] = useState(false);
  const [cannotSwallow, setCannotSwallow] = useState(false);
  const [copyState, setCopyState] = useState("");
  const [vitWeight, setVitWeight] = useState("900");
  const [vitUnit, setVitUnit] = useState<"g" | "kg">("g");
  const [vitStatus, setVitStatus] = useState<"adult" | "higher">("adult");
  const [activeIngredient, setActiveIngredient] = useState("");
  const [productAmount, setProductAmount] = useState("");
  const [otherIngredients, setOtherIngredients] = useState("");
  const [productResult, setProductResult] = useState<ReturnType<typeof classifyVitaminCProduct> | null>(null);
  const [foodQuery, setFoodQuery] = useState("");
  const [portion, setPortion] = useState("10");
  const [libraryType, setLibraryType] = useState<LibraryType>("disease");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [weights, setWeights] = useState<WeightRow[]>([]);
  const [weightsLoaded, setWeightsLoaded] = useState(false);
  const [weightDate, setWeightDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [weightValue, setWeightValue] = useState("");
  const [weightNote, setWeightNote] = useState("");
  const [weightError, setWeightError] = useState("");

  const triage = useMemo(() => evaluateTriage(
    data.triage as Parameters<typeof evaluateTriage>[0], selected,
    { rapidDeterioration: rapid, extremeWeakness: weak, cannotSwallow },
  ), [data.triage, selected, rapid, weak, cannotSwallow]);

  const triageCopy = {
    emergency: ["立即急診", "現在電話聯絡可處理緊急穩定的動物醫院並出發；不要等一般門診空位。"],
    "same-day": ["同日聯絡熟悉天竺鼠的獸醫", "今天完成電話評估與就醫安排；若惡化，立即升級急診。"],
    soon: ["儘快安排評估並密切監測", "記錄食量、糞尿、呼吸與體重；任何惡化都要升級。"],
    unknown: ["沒有足夠資料排除疾病", "未勾選不代表健康；和平常不同就聯絡獸醫。"],
  }[triage.level] ?? ["需要評估", "請聯絡熟悉天竺鼠的獸醫。"];

  const weightG = Number(vitWeight) * (vitUnit === "kg" ? 1000 : 1);
  let vitamin: ReturnType<typeof calculateVitaminC> | null = null;
  try { vitamin = calculateVitaminC(weightG, vitStatus); } catch { vitamin = null; }
  const formatMg = (value: number) => value.toLocaleString("zh-TW", { maximumFractionDigits: 1 });

  const portionNumber = Number(portion);
  const portionValid = Number.isFinite(portionNumber) && portionNumber >= 0 && portionNumber <= 500;
  const foods = data.foods.filter((food) => normalize(`${food.name} ${food.category} ${food.use} ${food.note}`).includes(normalize(foodQuery)));

  const matches = (text: string) => normalize(text).includes(normalize(libraryQuery));
  const diseases = data.diseases.filter((item) => matches(`${item.name} ${item.synonyms.join(" ")} ${item.category} ${item.summary} ${item.signs.join(" ")}`));
  const drugs = data.drugs.filter((item) => matches(`${item.name} ${item.group} ${item.role} ${item.owner}`));
  const herbs = data.herbs.filter((item) => matches(`${item.name} ${item.finding} ${item.verdict}`));
  const sources = data.sources.filter((item) => matches(`${item.id} ${item.title} ${item.type} ${item.note}`));

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const parsed = JSON.parse(localStorage.getItem("tunan-weight-log") ?? "[]");
        if (Array.isArray(parsed)) setWeights(parsed.filter((row) => row && typeof row.date === "string" && Number.isFinite(row.weight)));
      } catch { /* Invalid local data is ignored, never uploaded. */ }
      setWeightsLoaded(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (weightsLoaded) localStorage.setItem("tunan-weight-log", JSON.stringify(weights));
  }, [weights, weightsLoaded]);

  async function copyTriage() {
    const symptoms = data.triage.filter((item) => selected.includes(item.id)).map((item) => item.title).join("、") || "未勾選";
    try {
      await navigator.clipboard.writeText(`天竺鼠就醫通報｜分流：${triageCopy[0]}｜症狀：${symptoms}｜快速惡化：${rapid ? "是" : "否"}｜極度虛弱：${weak ? "是" : "否"}｜吞嚥異常：${cannotSwallow ? "是" : "否"}`);
      setCopyState("已複製，可貼給院所。");
    } catch { setCopyState("瀏覽器未允許複製，請手動記下勾選項目。"); }
  }

  function checkProduct(event: FormEvent) {
    event.preventDefault();
    setProductResult(activeIngredient.trim() && productAmount.trim()
      ? classifyVitaminCProduct(activeIngredient, otherIngredients)
      : "insufficient");
  }

  function addWeight(event: FormEvent) {
    event.preventDefault();
    const weight = Number(weightValue);
    if (!weightDate || !Number.isFinite(weight) || weight < 100 || weight > 2500) {
      setWeightError("請輸入日期與 100–2500 g 的實測體重。"); return;
    }
    setWeights((rows) => [...rows, { id: `${Date.now()}`, date: weightDate, weight, note: weightNote.trim() }].sort((a, b) => a.date.localeCompare(b.date)));
    setWeightValue(""); setWeightNote(""); setWeightError("");
  }

  function exportWeights() {
    const csv = "\uFEFF日期,體重_g,註記\r\n" + weights.map((row) => [row.date, row.weight, row.note].map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "天竺鼠體重紀錄.csv"; link.click(); URL.revokeObjectURL(url);
  }

  return <>
    <a className="skip-link" href="#main">跳到主要內容</a>
    <header className="sticky-shell">
      <div className="emergency-strip"><strong>完全不吃、呼吸費力、腹部脹硬、無尿或倒臥：不要等待。</strong><a href="#emergency">立即分流 →</a></div>
      <div className="nav-row">
        <a className="brand" href="#top"><img src="/guinea-pig-mark.svg" alt="" /><span><b>豚安</b><small>Guinea Pig Care Taiwan</small></span></a>
        <nav aria-label="主要導覽"><a href="#emergency">急症</a><a href="#daily">日常</a><a href="#nutrition">營養</a><a href="#library">資料庫</a><a href="#taiwan">台灣</a><a href="#weight-log">紀錄</a><a href="#evidence">證據</a></nav>
      </div>
    </header>

    <main id="main">
      <section className="hero section" id="top">
        <div className="hero-copy"><p className="kicker">台灣天竺鼠飼主安全指南</p><h1>先判斷急不急，<br />再做安全的事。</h1><p className="lede">把急症分流、日常營養、疾病與用藥風險放在同一處。本站用於教育、準備與溝通，不診斷、不開處方。</p><div className="actions"><a className="button danger" href="#emergency">立即判斷是否急診</a><a className="button secondary" href="#daily">查看日常照護</a></div><p className="reviewed">資料版 {data.meta.version} · 審閱日 {data.meta.lastReviewed} · {data.sources.length} 筆登錄來源</p></div>
        <div className="hero-field" aria-label="網站資料範圍"><img src="/guinea-pig-mark.svg" alt="天竺鼠品牌插圖" /><div><b>{data.triage.length}</b><span>項急症警訊</span></div><div><b>{data.diseases.length}</b><span>個疾病主題</span></div><div><b>{data.foods.length}</b><span>種食物資料</span></div></div>
      </section>

      <section className="section emergency" id="emergency">
        <div className="section-head"><div><p className="kicker">01 · EMERGENCY</p><h2>急症分流</h2></div><p>這是明確規則，不是 AI 猜診斷。任一紅旗即急診；橙色症狀合併快速惡化、極度虛弱或吞嚥異常也升級。 <Sources ids={[2, 4, 5, 6]} map={sourceMap} /></p></div>
        <div className="triage-layout">
          <fieldset className="symptoms"><legend>{data.triage.length} 項症狀（可複選）</legend>{data.triage.map((item) => <label className="check-card" key={item.id}><input type="checkbox" checked={selected.includes(item.id)} onChange={() => setSelected((items) => items.includes(item.id) ? items.filter((id) => id !== item.id) : [...items, item.id])} /><span><b>{item.title}</b><small>{item.detail}</small></span></label>)}</fieldset>
          <div className="triage-side"><fieldset className="modifiers"><legend>加重條件</legend><label><input type="checkbox" checked={rapid} onChange={(e) => setRapid(e.target.checked)} />數小時內快速惡化</label><label><input type="checkbox" checked={weak} onChange={(e) => setWeak(e.target.checked)} />比平常明顯虛弱</label><label><input type="checkbox" checked={cannotSwallow} onChange={(e) => setCannotSwallow(e.target.checked)} />無法正常吞嚥</label></fieldset>
            <div className={`triage-result ${triage.level}`} aria-live="polite"><span className="result-label">{triageCopy[0]}</span><h3>{triageCopy[1]}</h3>{triage.reasons.length > 0 && <p><b>升級原因：</b>{triage.reasons.join("、")}</p>}<p><b>現在可做：</b>保持安靜與適溫，帶上體重、症狀時間、用藥包裝與排泄紀錄，先電話說明「天竺鼠急症」。 <Sources ids={[2, 4, 6]} map={sourceMap} /></p>{triage.feedingBlocked ? <p className="feeding-block"><b>硬性禁止：</b>不要支持餵食或灌水。呼吸困難、倒臥、腹脹或吞嚥異常時先急診評估。 <Sources ids={[4, 6]} map={sourceMap} /></p> : <p className="feeding-note">未顯示硬性禁忌不等於可自行灌食；必須先排除阻塞與吞嚥問題。 <Sources ids={[4, 6]} map={sourceMap} /></p>}<button className="button" type="button" onClick={copyTriage}>複製電話摘要</button>{copyState && <small>{copyState}</small>}</div>
          </div>
        </div>
      </section>

      <section className="section" id="daily">
        <div className="section-head"><div><p className="kicker">02 · DAILY CARE</p><h2>日常照護與生命階段</h2></div><p>共同基線是無限量草本牧草、新鮮飲水、少量原味草本顆粒與多樣葉菜；各來源對杯數與茶匙數並不一致，以下不假裝有單一精確份量。 <Sources ids={[1, 2, 12]} map={sourceMap} /></p></div>
        <div className="baseline-grid"><article><b>無限量牧草</b><p>保持乾燥新鮮、全天可取用。 <Sources ids={[1]} map={sourceMap} /></p></article><article><b>每天觀察</b><p>食量、糞尿、呼吸、姿勢與互動。 <Sources ids={[2, 4]} map={sourceMap} /></p></article><article><b>固定量體重</b><p>至少每週同時段；食量不穩或慢性病時依獸醫建議加密。 <Sources ids={[2, 4]} map={sourceMap} /></p></article><article><b>維生素 C 每日供應</b><p>不能把一週需要量集中一次給。 <Sources ids={[1, 13]} map={sourceMap} /></p></article></div>
        <div className="stage-grid">{Object.entries(data.lifeStages).map(([key, stage]) => <article className="stage-card" key={key}><span className="leaf-number">{String(Object.keys(data.lifeStages).indexOf(key) + 1).padStart(2, "0")}</span><h3>{stage.title}</h3><p>{stage.summary} <Sources ids={stageSources[key] ?? [1, 2]} map={sourceMap} /></p><ul>{stage.items.map((item) => <li key={item}>{item} <Sources ids={stageSources[key] ?? [1, 2]} map={sourceMap} /></li>)}</ul></article>)}</div>
      </section>

      <section className="section alt" id="nutrition">
        <div className="section-head"><div><p className="kicker">03 · NUTRITION</p><h2>維生素 C 與藥局標示</h2></div><p>計算器只算每日營養參考，不算治療量、處方或一週總量。 <Sources ids={[1, 13]} map={sourceMap} /></p></div>
        <div className="tool-grid">
          <article className="tool-card"><h3>每日維生素 C 參考</h3><label>實測體重<div className="input-row"><input type="number" min={vitUnit === "g" ? 100 : .1} max={vitUnit === "g" ? 2500 : 2.5} step={vitUnit === "g" ? 1 : .01} value={vitWeight} onChange={(e) => setVitWeight(e.target.value)} /><select value={vitUnit} onChange={(e) => setVitUnit(e.target.value as "g" | "kg")}><option value="g">g</option><option value="kg">kg</option></select></div></label><label>狀態<select value={vitStatus} onChange={(e) => setVitStatus(e.target.value as "adult" | "higher")}><option value="adult">健康成年</option><option value="higher">成長／懷孕／泌乳／生病</option></select></label><div className="calc-result" aria-live="polite">{vitamin ? <><small>{vitStatus === "adult" ? "健康成年每日範圍" : "每日營養參考起點"}</small><strong>{vitamin.maximumMg === null ? `至少約 ${formatMg(vitamin.minimumMg)} mg／日` : `${formatMg(vitamin.minimumMg)}–${formatMg(vitamin.maximumMg)} mg／日`}</strong><p>公式：{formatMg(weightG)} g ÷ 1000 × {vitStatus === "adult" ? "10–25" : "30"} mg/kg。{vitStatus === "higher" && "疾病狀態不是治療量，更高用量由獸醫決定。"} <Sources ids={[1, 13]} map={sourceMap} /></p></> : <b>請輸入 100–2500 g 的實測體重。</b>}</div></article>
          <article className="tool-card"><h3>藥局產品標示檢核</h3><p>不是藥物推薦器；只檢查單方抗壞血酸標示是否足夠清楚，不依含量產生給藥指示。</p><form onSubmit={checkProduct}><label>有效成分<input value={activeIngredient} onChange={(e) => setActiveIngredient(e.target.value)} placeholder="例：抗壞血酸" /></label><label>每錠／每包／每 mL 含量<input value={productAmount} onChange={(e) => setProductAmount(e.target.value)} placeholder="照包裝抄寫" /></label><label>其他全部成分<textarea value={otherIngredients} onChange={(e) => setOtherIngredients(e.target.value)} placeholder="含甜味劑、酒精、咖啡因、複方時全部抄寫" /></label><button className="button" type="submit">檢查標示</button></form>{productResult && <div className={`product-result ${productResult}`} aria-live="polite"><b>{{ clear: "成分資訊較清楚，但仍需確認用途", unsafe: "含不適合自行使用的成分", insufficient: "資訊不足，不能計算或推薦" }[productResult]}</b><p>一般人用藥局買得到，不等於適合天竺鼠；請帶完整包裝詢問獸醫。 <Sources ids={[1, 4, 7, 22]} map={sourceMap} /></p></div>}</article>
        </div>
      </section>

      <section className="section" id="foods">
        <div className="section-head"><div><p className="kicker">04 · FOOD DATABASE</p><h2>食物營養資料庫</h2></div><p>數值為每 100 g 近似值，會因品種、成熟度與保存而變；34 筆尚未逐筆綁定 FDC item，不用單一食物精算治療。 <Sources ids={[1, 12]} map={sourceMap} /></p></div>
        <div className="filters"><label>搜尋食物<input type="search" value={foodQuery} onChange={(e) => setFoodQuery(e.target.value)} placeholder="甜椒、葉菜、水果…" /></label><label>估算份量（g）<input type="number" min="0" max="500" step="1" value={portion} onChange={(e) => setPortion(e.target.value)} /></label></div>
        {!portionValid && <p className="error">份量請輸入 0–500 g。</p>}<div className="food-grid">{foods.map((food) => <article key={food.name}><div><span>{food.category}</span><h3>{food.name}</h3></div><dl><div><dt>維生素 C／100g</dt><dd>{food.vitC.toFixed(1)} mg</dd></div><div><dt>鈣／100g</dt><dd>{food.calcium.toFixed(0)} mg</dd></div><div><dt>糖／定位</dt><dd>{food.sugar} · {food.use}</dd></div>{portionValid && <><div><dt>{portionNumber}g 估算維生素 C</dt><dd>{estimateFoodNutrient(food.vitC, portionNumber).toFixed(1)} mg</dd></div><div><dt>{portionNumber}g 估算鈣</dt><dd>{estimateFoodNutrient(food.calcium, portionNumber).toFixed(1)} mg</dd></div></>}</dl><p>{food.note} <Sources ids={[12]} map={sourceMap} /></p></article>)}</div>{foods.length === 0 && <p className="empty">找不到食物；不要把搜尋不到解讀為可餵。</p>}
      </section>

      <section className="section alt" id="library">
        <div className="section-head"><div><p className="kicker">05 · CLINICAL LIBRARY</p><h2>疾病、藥物、中草藥與來源</h2></div><p>疾病條目是辨識警訊與準備就醫，不是線上確診。藥物資料刻意不提供 mg/kg、頻率或療程。</p></div>
        <div className="filters library-filters"><label>資料類型<select value={libraryType} onChange={(e) => setLibraryType(e.target.value as LibraryType)}><option value="disease">疾病（{data.diseases.length}）</option><option value="drug">藥物安全（{data.drugs.length}）</option><option value="herb">中草藥（{data.herbs.length}）</option><option value="source">證據來源（{data.sources.length}）</option></select></label><label>搜尋<input type="search" value={libraryQuery} onChange={(e) => setLibraryQuery(e.target.value)} placeholder="名稱、症狀、中英文關鍵字…" /></label></div>
        <div className="record-grid">
          {libraryType === "disease" && diseases.map((item) => <article className="record" key={item.id}><div className="record-meta"><span className={`urgency u-${item.urgency}`}>{urgencyText[item.urgency] ?? item.urgency}</span><span>{item.category}</span><Evidence level={item.evidence} /></div><h3>{item.name}</h3><p>{item.summary} <Sources ids={item.sources} map={sourceMap} /></p><small>適用：{item.age} · 同義詞：{item.synonyms.join("、")}</small><details><summary>展開警訊、可做與檢查</summary><ClaimList title="可能看見" items={item.signs} ids={item.sources} map={sourceMap} /><ClaimList title="立即升級警訊" items={item.redFlags} ids={item.sources} map={sourceMap} /><ClaimList title="現在安全可做" items={item.safeNow} ids={item.sources} map={sourceMap} /><ClaimList title="不要做" items={item.avoid} ids={item.sources} map={sourceMap} /><ClaimList title="獸醫可能安排的檢查" items={item.diagnostics} ids={item.sources} map={sourceMap} /><h4>治療方向</h4><p>{item.treatment} <Sources ids={item.sources} map={sourceMap} /></p></details></article>)}
          {libraryType === "drug" && drugs.map((item) => <article className="record" key={`${item.group}-${item.name}`}><div className="record-meta"><span>{item.group}</span><span className={`risk r-${item.risk}`}>風險：{item.risk}</span><Evidence level={item.evidence} /></div><h3>{item.name}</h3><p><b>獸醫可能使用：</b>{item.role} <Sources ids={[4, 5, 22]} map={sourceMap} /></p><p><b>飼主規則：</b>{item.owner} <Sources ids={[4, 5, 22]} map={sourceMap} /></p><p><b>取得：</b>{item.access} <Sources ids={[7, 8, 9, 10, 11]} map={sourceMap} /></p></article>)}
          {libraryType === "herb" && herbs.map((item) => <article className="record" key={item.name}><div className="record-meta"><Evidence level={item.evidence} /></div><h3>{item.name}</h3><p>{item.finding}</p>{item.name.startsWith("魚腥草") && <p className="source-gap">直接天竺鼠資料僅見每組 5 隻的人工誘發咳嗽模型，並非自然罹病寵物的治療試驗，未建立臨床療效、家庭劑量或長期安全性。<a href="https://ijpjournal.com/wp-content/uploads/2023/07/13-Vol.-10-Issue-7-July-2023-IJP-RA-631.pdf" target="_blank" rel="noreferrer">查看研究 PDF ↗</a></p>}<p className="verdict"><b>本站結論：</b>{item.verdict}</p><p className="source-gap">交接資料未提供此項的直接來源 ID；不得把本摘要當成療效或劑量依據。物種疾病基線：<Sources ids={[4, 5]} map={sourceMap} /></p></article>)}
          {libraryType === "source" && sources.map((item) => <article className="record source" id={`source-${item.id}`} key={item.id}><span className="source-id">[{item.id}]</span><h3><a href={item.url} target="_blank" rel="noreferrer">{item.title}</a></h3><p>{item.year} · {item.type}</p><small>{item.note}</small></article>)}
        </div>
        {((libraryType === "disease" && !diseases.length) || (libraryType === "drug" && !drugs.length) || (libraryType === "herb" && !herbs.length) || (libraryType === "source" && !sources.length)) && <p className="empty">找不到結果。症狀快速惡化時，搜尋不到也不能延後就醫。</p>}
      </section>

      <section className="section" id="taiwan">
        <div className="section-head"><div><p className="kicker">06 · TAIWAN</p><h2>合法查核與家庭備援</h2></div><p>動物用處方藥須由獸醫處方；「藥局有貨」不等於天竺鼠適用。詳見<a href="https://law.moa.gov.tw/LawContent.aspx?id=FL035300" target="_blank" rel="noreferrer">動物用處方藥品販賣及使用管理辦法 ↗</a>。 <Sources ids={[7, 8, 9, 10, 11]} map={sourceMap} /></p></div>
        <div className="taiwan-grid"><article className="legal-card"><h3>2026 制度提醒</h3><p>原規劃 2026/7/1 的「非經濟動物使用人用藥品」機制未按原日期施行；本站不把它列為現行購藥途徑。以<a href="https://www.moa.gov.tw/theme_data.php?id=10109&amp;sub_theme=agri&amp;theme=news" target="_blank" rel="noreferrer">農業部 2026/4 官方說明 ↗</a>與獸醫處方為準。</p><div className="official-links"><a href="https://amdrug2.aphia.gov.tw/sale-license-query" target="_blank" rel="noreferrer">動物用藥販賣業許可證查詢 ↗</a><a href="https://amdrug2.aphia.gov.tw/license-query" target="_blank" rel="noreferrer">動物用藥品許可證查詢 ↗</a><a href="https://amdrug2.aphia.gov.tw/law-faq" target="_blank" rel="noreferrer">官方動物用藥法規 FAQ ↗</a><a href="https://data.gov.tw/dataset/8705" target="_blank" rel="noreferrer">全國動物醫院資料集 ↗</a></div><p className="warning">標示 24 小時不代表接天竺鼠；出發前電話確認物種、當班能力與是否需轉診。</p></article>
          <article className="kit"><h3>可以準備</h3><ul><li>1 g 刻度電子秤與體重紀錄</li><li>溫濕度計、硬殼運輸箱、毛巾</li><li>熟悉牧草、顆粒、飲水與病歷</li><li>小包裝無菌 0.9% 生理食鹽水，只供外部沖洗；不可注射，開封即棄</li><li>平日門診、夜間急診與備援電話</li></ul><Sources ids={[2, 6]} map={sourceMap} /></article><article className="kit no"><h3>不要當作備用藥</h3><ul><li>剩餘抗生素或犬貓處方</li><li>人用止痛、感冒或止瀉藥</li><li>促進腸胃藥、利尿劑、類固醇</li><li>高濃度驅蟲藥、精油或中藥複方</li><li>沒有毫克與完整成分的滴劑</li></ul><Sources ids={[4, 5, 22]} map={sourceMap} /></article></div>
      </section>

      <section className="section alt" id="weight-log">
        <div className="section-head"><div><p className="kicker">07 · LOCAL TOOL</p><h2>本機體重紀錄</h2></div><p>資料只存此瀏覽器，可匯出 CSV 或一鍵刪除；趨勢不等於診斷。體重下降合併不吃、糞便變少或虛弱時聯絡獸醫。 <Sources ids={[2, 4]} map={sourceMap} /></p></div>
        <div className="weight-layout"><form className="weight-form" onSubmit={addWeight}><label>日期<input type="date" value={weightDate} onChange={(e) => setWeightDate(e.target.value)} /></label><label>體重（g）<input type="number" min="100" max="2500" step="1" value={weightValue} onChange={(e) => setWeightValue(e.target.value)} /></label><label>註記<input value={weightNote} onChange={(e) => setWeightNote(e.target.value)} placeholder="食量、症狀、就醫事件" /></label>{weightError && <p className="error" role="alert">{weightError}</p>}<button className="button" type="submit">加入紀錄</button></form><div className="weight-data"><div className="weight-actions"><button className="button secondary" type="button" disabled={!weights.length} onClick={exportWeights}>匯出 CSV</button><button className="text-button" type="button" disabled={!weights.length} onClick={() => { if (confirm("確定刪除這個瀏覽器內的全部體重紀錄？")) setWeights([]); }}>刪除全部</button></div>{weights.length ? <div className="table-wrap"><table><thead><tr><th>日期</th><th>體重</th><th>註記</th><th></th></tr></thead><tbody>{[...weights].reverse().map((row) => <tr key={row.id}><td>{row.date}</td><td>{row.weight} g</td><td>{row.note || "—"}</td><td><button className="text-button" type="button" onClick={() => setWeights((items) => items.filter((item) => item.id !== row.id))}>刪除</button></td></tr>)}</tbody></table></div> : <p className="empty">尚無紀錄。固定同一台秤、同一時段，比目測更容易看見變化。</p>}</div></div>
      </section>

      <section className="section evidence-section" id="evidence">
        <div className="section-head"><div><p className="kicker">08 · EVIDENCE</p><h2>證據與限制一起看</h2></div><p>有來源不代表來源支持頁面每一句；疾病條目使用其綁定編號，藥物與草藥仍有逐項來源缺口。</p></div>
        <div className="evidence-grid">{Object.entries(evidenceText).map(([level, text]) => <article key={level}><Evidence level={level} /><h3>{text}</h3><p>{level === "A" ? "可支持較明確的物種主張，仍須看族群與限制。" : level === "B" ? "可描述臨床關聯與結果，不過度推成因果。" : level === "C" ? "用於照護基線與保守分流，持續尋找原始研究。" : "只呈現不確定性與風險，不建立治療劑量。"}</p></article>)}</div>
        <div className="limitations"><h3>目前不能宣稱</h3><ul><li>沒有讀完世界上所有書籍、論文、付費資料與未公開病例。</li><li>未由異寵專科獸醫逐條正式簽核；急症、支持餵食、抗菌藥與懷孕內容尤其需要審閱。</li><li>無法提供台灣藥局、電商或醫院的即時庫存與接診能力。</li><li>食物尚未逐筆綁定 FDC ID；中草藥尚缺項目級直接來源。</li></ul><p>最後審閱：{data.meta.lastReviewed}。法規、產品狀態與院所能力可能隨時改變。</p></div>
      </section>
    </main>

    <footer><div><b>豚安</b><p>教育、分流與就醫準備；不取代獸醫診斷、檢查、處方或急診。</p></div><a href="#top">回到頂端 ↑</a></footer>
  </>;
}
