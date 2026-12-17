(() => {
  const translations = new Map([
    ['値引きの内訳を確認', 'Check the discounts'],
    ['末尾にまとめて印字された会員割引を、対象商品ごとに確かめる。', 'See how the membership discount at the bottom of the receipt breaks down by item.'],
    ['クーポンの適用漏れを確認', 'Check for a missing coupon'],
    ['2点で150円引きの店頭クーポンを提示。レシートの合計と適用結果を照合する。', 'You presented a coupon for ¥150 off two items. Check the receipt total and whether the coupon was applied.'],
    ['小銭のお釣りを確認', 'Check the cash change'],
    ['レシートのお釣り366円と、受け取った316円を照合する。', 'Compare the ¥366 change shown on the receipt with the ¥316 you received.'],
    ['商品券と現金の併用を確認', 'Check a gift voucher and cash payment'],
    ['商品券1,000円を使い、残り480円を現金で支払う。', 'Use a ¥1,000 gift voucher and pay the remaining ¥480 in cash.'],
    ['券種不明で確認を保留', 'Check a voucher with unknown terms'],
    ['額面1,000円で会計は800円。紙の商品券の種類と、お釣りの扱いを確かめる。', 'The ¥1,000 paper voucher exceeds the ¥800 total. Identify the voucher and check its change policy.'],
    ['ひだまりマート', 'Hidamari Market'],
    ['こもれび食品店', 'Komorebi Grocery'],
    ['かもめスーパー', 'Kamome Supermarket'],
    ['セミセルフレジ', 'Cashier scans, customer pays'],
    ['有人レジ', 'Staffed checkout'],
    ['小松菜', 'Komatsuna greens'],
    ['ヨーグルト', 'Yogurt'],
    ['しめじ', 'Shimeji mushrooms'],
    ['豆腐', 'Tofu'],
    ['食パン', 'Sandwich bread'],
    ['洗剤', 'Laundry detergent'],
    ['保存容器', 'Food storage containers'],
    ['指定ごみ袋', 'Municipal trash bags'],
    ['プリペイド残高チャージ', 'Prepaid balance top-up'],
    ['ミニトマト', 'Cherry tomatoes'],
    ['牛肉', 'Beef'],
    ['キャベツ', 'Cabbage'],
    ['米', 'Rice'],
    ['卵', 'Eggs'],
    ['米酢', 'Rice vinegar'],
    ['鶏肉', 'Chicken'],
    ['りんご', 'Apples'],
    ['牛乳', 'Milk'],
    ['切り身', 'Fish fillets'],
    ['だいこん', 'Daikon radish'],
    ['油揚げ', 'Fried tofu'],
    ['賞味期限まで2日', 'Best-before in 2 days'],
    ['賞味期限まで4日', 'Best-before in 4 days'],
    ['賞味期限は明日', 'Best-before tomorrow'],
    ['会員割引 3円 × 3点', 'Member discount: ¥3 × 3'],
    ['会員割引', 'Member discount'],
    ['F印の会員割引（単品の本体価格 × 3/103、円未満切捨て）', 'Member discount on F-marked items (pre-tax unit price × 3/103, rounded down)'],
    ['ミニトマト2点で150円引き（対象商品2点、レジで提示済みと仮定）', '¥150 off 2 packs of cherry tomatoes (2 eligible packs, coupon assumed presented)'],
    ['りんご2点セット値引き', 'Two-apple bundle discount'],
    ['りんご2点', '2 apples'],
    ['会計クーポン', 'Basket coupon'],
    ['りんご2点で80円引き', '¥80 off 2 apples'],
  ]);

  const receiptTranslations = new Map([
    ...translations,
    ['買い物レシート［デモ］', 'Receipt [demo]'],
    ['割引前小計', 'Subtotal before discounts'],
    ['会員割引（F・単品ごと）', 'Member discount (F, per unit)'],
    ['外税', 'Tax added'],
    ['税込合計', 'Total incl. tax'],
    ['合計', 'Total'],
    ['現金お預かり', 'Cash tendered'],
    ['お預かり', 'Tendered'],
    ['お釣り', 'Change'],
    ['カード支払', 'Card payment'],
    ['商品券額面', 'Gift voucher face value'],
    ['商品券', 'Gift voucher'],
    ['適用金額・釣銭の印字なし', 'Applied amount and change unprinted'],
  ]);

  function scenarioEnglish(value) {
    return translations.get(value) ?? value;
  }

  function englishReceipt(receiptText) {
    return [...receiptTranslations.keys()]
      .sort((first, second) => second.length - first.length)
      .reduce((receipt, label) => receipt.replaceAll(label, receiptTranslations.get(label)), receiptText)
      .replace(/([0-9,]+)円/g, '¥$1')
      .replace(/　/g, ' ');
  }

  window.scenarioEnglish = scenarioEnglish;
  window.EnglishScenarios = window.Scenarios.map((scenario) => ({
    ...scenario,
    title: scenarioEnglish(scenario.title),
    description: scenarioEnglish(scenario.description),
    store: scenarioEnglish(scenario.store),
    lane: scenarioEnglish(scenario.lane),
    receiptText: englishReceipt(scenario.receiptText),
    items: scenario.items.map((item) => ({
      ...item,
      name: scenarioEnglish(item.name),
      ...(item.expiry ? {expiry: scenarioEnglish(item.expiry)} : {}),
    })),
    auditInput: {
      ...scenario.auditInput,
      discounts: scenario.auditInput.discounts.map((discount) => ({
        ...discount,
        label: scenarioEnglish(discount.label),
        ...(discount.target ? {target: scenarioEnglish(discount.target)} : {}),
      })),
      expected: scenario.auditInput.expected.map((entry) => ({...entry, label: scenarioEnglish(entry.label)})),
    },
  }));
})();
