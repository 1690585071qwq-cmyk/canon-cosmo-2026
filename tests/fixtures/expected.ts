// Hand-written oracle, independent of the parser, replay algorithm and UI.
export const afterThree = {
  "A.time": ["14:00", "D1", "M1", 1],
  "A.room": ["B204", "D2", "M2", 2],
  "A.bring": ["one A4 sheet", "D1", "M1", 1],
  "B.time": ["16:00", "D3", "M3", 2],
  "B.room": ["B204", "D2", "M2", 2],
  "B.bring": ["one A4 sheet", "D1", "M1", 1],
}
export const afterReturn = { ...afterThree, "B.time": ["14:00", "D6", "M6", 3] }
export const repost = { A: ["matches", "changed", "matches"], B: ["changed", "changed", "matches"] }
export { M1, M2, M3, M4, M5, M6, S1, N1 } from "../../src/demo/scenario"
