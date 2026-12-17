window.Scenarios = [
  {
    id: 'discount-breakdown',
    title: '値引きの内訳を確認',
    description: '末尾にまとめて印字された会員割引を、対象商品ごとに確かめる。',
    store: 'ひだまりマート',
    lane: 'セミセルフレジ',
    receiptText: `ひだまりマート　買い物レシート［デモ］
F 小松菜　118円 × 3            354円
F ヨーグルト　122円           122円
F しめじ　132円               132円
F 豆腐　170円                 170円
F 食パン　300円               300円
  洗剤　570円                 570円
  保存容器　753円             753円
  指定ごみ袋　100円           100円
  プリペイド残高チャージ     1,000円
──────────────────
割引前小計                   3,501円
会員割引（F・単品ごと）        −27円
外税 8%                         84円
外税 10%                       132円
合計                         3,690円
お預かり                     4,000円
お釣り                         310円`,
    items: [
      {name: '小松菜', qty: 3, amount: 354, category: 'food', atHome: 1},
      {name: 'ヨーグルト', qty: 1, amount: 122, category: 'food', atHome: 2, expiry: '賞味期限まで2日'},
      {name: 'しめじ', qty: 1, amount: 132, category: 'food', atHome: 0},
      {name: '豆腐', qty: 1, amount: 170, category: 'food', atHome: 0},
      {name: '食パン', qty: 1, amount: 300, category: 'food', atHome: 1},
      {name: '洗剤', qty: 1, amount: 570, category: 'other', atHome: null},
      {name: '保存容器', qty: 1, amount: 753, category: 'other', atHome: null},
      {name: '指定ごみ袋', qty: 1, amount: 100, category: 'other', atHome: null},
      {name: 'プリペイド残高チャージ', qty: 1, amount: 1000, category: 'other', atHome: null},
    ],
    auditInput: {
      subtotal: 3501, printedTotal: 3690, externalTax: 216,
      discounts: [
        {label: '会員割引 3円 × 3点', kind: 'item', amount: 9, via: 'reconstructed', target: '小松菜'},
        {label: '会員割引', kind: 'item', amount: 3, via: 'reconstructed', target: 'ヨーグルト'},
        {label: '会員割引', kind: 'item', amount: 3, via: 'reconstructed', target: 'しめじ'},
        {label: '会員割引', kind: 'item', amount: 4, via: 'reconstructed', target: '豆腐'},
        {label: '会員割引', kind: 'item', amount: 8, via: 'reconstructed', target: '食パン'},
      ],
      expected: [{label: 'F印の会員割引（単品の本体価格 × 3/103、円未満切捨て）', amount: 27, appliedAmount: 27, evidence: true}],
      tender: {cashPrinted: 4000, changePrinted: 310, cashActual: 4000, changeActual: 310, voucherFace: 0, voucherApplied: 0, voucherPolicy: 'unknown', otherApplied: 0},
      budget: {monthLimit: 45000, monthSpent: 32150, yearLimit: 540000, yearSpent: 472400, foodAmount: 1135},
    },
  },
  {
    id: 'coupon-missing',
    title: 'クーポンの適用漏れを確認',
    description: '2点で150円引きの店頭クーポンを提示。レシートの合計と適用結果を照合する。',
    store: 'こもれび食品店',
    lane: '有人レジ',
    receiptText: `こもれび食品店　買い物レシート［デモ］
ミニトマト　198円 × 2          396円
牛肉                           628円
キャベツ                       168円
──────────────────
税込合計                     1,192円
カード支払                   1,192円`,
    items: [
      {name: 'ミニトマト', qty: 2, amount: 396, category: 'food', atHome: 0},
      {name: '牛肉', qty: 1, amount: 628, category: 'food', atHome: 0},
      {name: 'キャベツ', qty: 1, amount: 168, category: 'food', atHome: 1},
    ],
    auditInput: {
      subtotal: 1192, printedTotal: 1192, externalTax: 0, discounts: [],
      expected: [{label: 'ミニトマト2点で150円引き（対象商品2点、レジで提示済みと仮定）', amount: 150, appliedAmount: 0, evidence: true}],
      tender: {cashPrinted: 0, changePrinted: 0, cashActual: null, changeActual: null, voucherFace: 0, voucherApplied: 0, voucherPolicy: 'unknown', otherApplied: 1192},
      budget: {monthLimit: 45000, monthSpent: 32150, yearLimit: 540000, yearSpent: 472400, foodAmount: 1192},
    },
  },
  {
    id: 'cash-handoff',
    title: '小銭のお釣りを確認',
    description: 'レシートのお釣り366円と、受け取った316円を照合する。',
    store: 'かもめスーパー',
    lane: '有人レジ',
    receiptText: `かもめスーパー　買い物レシート［デモ］
米                           1,128円
卵                             258円
米酢                           248円
──────────────────
税込合計                     1,634円
現金お預かり                 2,000円
お釣り                         366円`,
    items: [
      {name: '米', qty: 1, amount: 1128, category: 'food', atHome: 0},
      {name: '卵', qty: 1, amount: 258, category: 'food', atHome: 4, expiry: '賞味期限まで4日'},
      {name: '米酢', qty: 1, amount: 248, category: 'food', atHome: 1},
    ],
    auditInput: {
      subtotal: 1634, printedTotal: 1634, externalTax: 0, discounts: [], expected: [],
      tender: {cashPrinted: 2000, changePrinted: 366, cashActual: 2000, changeActual: 316, voucherFace: 0, voucherApplied: 0, voucherPolicy: 'unknown', otherApplied: 0},
      budget: {monthLimit: 45000, monthSpent: 32150, yearLimit: 540000, yearSpent: 472400, foodAmount: 1634},
    },
  },
  {
    id: 'voucher-and-cash',
    title: '商品券と現金の併用を確認',
    description: '商品券1,000円を使い、残り480円を現金で支払う。',
    store: 'こもれび食品店',
    lane: '有人レジ',
    receiptText: `こもれび食品店　買い物レシート［デモ］
鶏肉                           680円
りんご　260円 × 2              520円
  りんご2点セット値引き        −80円
牛乳                           400円
──────────────────
会計クーポン                   −40円
税込合計                     1,480円
商品券                       1,000円
現金お預かり                 1,000円
お釣り                         520円`,
    items: [
      {name: '鶏肉', qty: 1, amount: 680, category: 'food', atHome: 0},
      {name: 'りんご', qty: 2, amount: 520, category: 'food', atHome: 0},
      {name: '牛乳', qty: 1, amount: 400, category: 'food', atHome: 1, expiry: '賞味期限は明日'},
    ],
    auditInput: {
      subtotal: 1600, printedTotal: 1480, externalTax: 0,
      discounts: [
        {label: 'りんご2点セット値引き', kind: 'group', amount: 80, via: 'printed', target: 'りんご2点'},
        {label: '会計クーポン', kind: 'basket', amount: 40, via: 'printed'},
      ],
      expected: [{label: 'りんご2点で80円引き', amount: 80, appliedAmount: 80, evidence: true}],
      tender: {cashPrinted: 1000, changePrinted: 520, cashActual: 1000, changeActual: 520, voucherFace: 1000, voucherApplied: 1000, voucherPolicy: 'no-change', otherApplied: 0},
      budget: {monthLimit: 45000, monthSpent: 32150, yearLimit: 540000, yearSpent: 472400, foodAmount: 1480},
    },
  },
  {
    id: 'voucher-unknown',
    title: '券種不明で確認を保留',
    description: '額面1,000円で会計は800円。紙の商品券の種類と、お釣りの扱いを確かめる。',
    store: 'かもめスーパー',
    lane: '有人レジ',
    receiptText: `かもめスーパー　買い物レシート［デモ］
切り身                         460円
だいこん                       140円
油揚げ                         200円
──────────────────
税込合計                       800円
商品券額面                   1,000円
適用金額・釣銭の印字なし`,
    items: [
      {name: '切り身', qty: 1, amount: 460, category: 'food', atHome: null},
      {name: 'だいこん', qty: 1, amount: 140, category: 'food', atHome: 1},
      {name: '油揚げ', qty: 1, amount: 200, category: 'food', atHome: 0},
    ],
    auditInput: {
      subtotal: 800, printedTotal: 800, externalTax: 0, discounts: [], expected: [],
      tender: {cashPrinted: null, changePrinted: null, cashActual: null, changeActual: null, voucherFace: 1000, voucherApplied: null, voucherPolicy: 'unknown', otherApplied: 0},
      budget: {monthLimit: 45000, monthSpent: 32150, yearLimit: 540000, yearSpent: 472400, foodAmount: 800},
    },
  },
];
