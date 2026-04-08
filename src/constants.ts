import { Category } from "./types";

export const CATEGORIES: Category[] = [
  {
    id: "prisms",
    name: "각기둥 선택",
    icon: "Box",
    color: "#4caf50",
    subItems: [
      "삼각기둥",
      "사각기둥",
      "오각기둥",
      "육각기둥",
    ],
  },
  {
    id: "drawing",
    name: "그리기 도구",
    icon: "PenTool",
    color: "#2196f3",
    subItems: [
      "실선 그리기",
      "점선 그리기",
      "색 채우기",
      "지우개",
      "전체 삭제",
    ],
  }
];
