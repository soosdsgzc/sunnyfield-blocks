const art = {
  heart: [
    "0110110",
    "1221221",
    "1322221",
    "1222221",
    "0122210",
    "0012100",
    "0001000",
  ],
  air: [
    "0011100",
    "0132210",
    "1323221",
    "1322221",
    "1222221",
    "0122210",
    "0011100",
  ],
  bread: [
    "0001110",
    "0012321",
    "0122321",
    "1222210",
    "1232100",
    "1221000",
    "0110000",
  ],
  power: [
    "0001000",
    "0012100",
    "1112111",
    "1232221",
    "0122210",
    "0121210",
    "0100010",
  ],
  sun: [
    "0001000",
    "0102010",
    "0022200",
    "1223221",
    "0022200",
    "0102010",
    "0001000",
  ],
  compass: [
    "0011100",
    "0133310",
    "1333211",
    "1332111",
    "1311331",
    "0133310",
    "0011100",
  ],
  paw: [
    "0100010",
    "1212121",
    "0101010",
    "0011100",
    "0123210",
    "1222221",
    "0110110",
  ],
  block: [
    "0111110",
    "1232221",
    "1222221",
    "1211121",
    "1111111",
    "1121211",
    "0111110",
  ],
  gem: [
    "0011100",
    "0123210",
    "1232221",
    "1222221",
    "0122210",
    "0012100",
    "0001000",
  ],
  book: [
    "1111111",
    "1231321",
    "1231321",
    "1231321",
    "1231321",
    "1111111",
    "0001000",
  ],
  dice: [
    "1111111",
    "1232321",
    "1323231",
    "1231321",
    "1323231",
    "1232321",
    "1111111",
  ],
};
export function icon(k) {
  const color =
    {
      heart: "berry",
      air: "sky",
      paw: "wood",
      block: "leaf",
      gem: "sky",
      book: "honey",
      compass: "berry",
      dice: "grain",
    }[k] || "honey";
  return (
    '<svg aria-hidden="true" class="pixel" viewBox="0 0 9 9" shape-rendering="crispEdges">' +
    art[k]
      .map((row, y) =>
        Array.from(row, (c, x) =>
          +c
            ? '<rect x="' +
              (x + 1) +
              '" y="' +
              (y + 1) +
              '" width="1" height="1" fill="var(--' +
              ["", "bark", color, "milk"][+c] +
              ')"/>'
            : "",
        ).join(""),
      )
      .join("") +
    "</svg>"
  );
}
export function gallery() {
  const b = (text, c = "") =>
      '<button class="btn ' + c + '">' + text + "</button>",
    row = (...a) => '<div class="flex">' + a.join("") + "</div>",
    track = '<div class="track"><i></i></div>',
    tile = (k, i) =>
      '<button class="tile ' +
      (i === 0 ? "active" : "") +
      '">' +
      icon(k) +
      "</button>",
    cells = [
      "block",
      "bread",
      "gem",
      "book",
      "paw",
      "block",
      "gem",
      "power",
      "heart",
    ],
    card = (k, t, ...a) =>
      '<section class="plaque"><h2>' +
      icon(k) +
      t +
      "</h2>" +
      a.join("") +
      "</section>";
  document.body.id = "gallery";
  document.body.className = "timber";
  document.body.innerHTML =
    "<main><header><h1>" +
    icon("block") +
    ' 晴野方块　·　木牌小屋</h1><div class="strip plaque">' +
    icon("sun") +
    " 早上 08:30　朝露原野　" +
    icon("compass") +
    " 东北</div></header><article>" +
    card(
      "paw",
      "我的角色",
      row(b("① 名字"), b(icon("dice") + " 随机一下")),
      row(b("② 样子"), b("③ 衣服"), b("④ 伙伴")),
      b("开始冒险", "primary"),
    ) +
    card(
      "book",
      "冒险手记",
      row("砍 4 块木头", "2 / 4"),
      track,
      b("去找一棵树", "primary"),
    ) +
    card(
      "block",
      "背包 · 合成",
      '<div class="smallgrid">' +
        cells.slice(0, 8).map(tile).join("") +
        "</div>",
      b("合成工作台", "primary"),
    ) +
    card(
      "compass",
      "我的地图",
      '<div class="map-sample">' + icon("compass") + "</div>",
      row(b("插旗"), b("回到家附近")),
    ) +
    card(
      "power",
      "暂停",
      b("继续探索", "primary"),
      row(b("保存"), b("导出")),
      b("返回菜单"),
    ) +
    card(
      "sun",
      "设置",
      row("音量", "60%"),
      track,
      row(b("低"), b("中", "primary"), b("高")),
      b("更多按键"),
    ) +
    card(
      "paw",
      "伙伴图鉴",
      row(icon("paw") + " 绒尾狐", "亲密 3 / 5"),
      track,
      b("跟我走", "primary"),
      b("在家等我"),
    ) +
    card(
      "heart",
      "再确认一次",
      "要离开这个世界吗？",
      b("再想想", "primary"),
      b("保存并退出"),
    ) +
    '</article><footer><div class="msg plaque">' +
    icon("power") +
    ' 任务完成，去领礼物吧！</div><div class="strip plaque">' +
    icon("heart") +
    " 20 / 20　" +
    icon("bread") +
    " 18 / 20　" +
    icon("power") +
    ' 战力 50</div><div class="strip plaque">' +
    cells.map(tile).join("") +
    "</div></footer></main>";
}
