export const crops = [
  {
    name: "蜜心萝卜",
    first: 68,
    seed: 320,
    food: 323,
    color: "#ff8b37",
    seconds: 20,
  },
  {
    name: "星灯番茄",
    first: 71,
    seed: 321,
    food: 324,
    color: "#f45843",
    seconds: 27,
  },
  {
    name: "甜铃玉米",
    first: 74,
    seed: 322,
    food: 325,
    color: "#ffc833",
    seconds: 34,
  },
];
export const cropFor = (id) =>
  crops.find((c) => id >= c.first && id < c.first + 3);
export const seedFor = (id) => crops.find((c) => c.seed === id);
