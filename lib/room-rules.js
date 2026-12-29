// 선물 방 규칙 (서버·설명 화면이 함께 씀)
export const ROOM_RULES = {
  ttlDays: 30,
  maxPicks: 30, // 방 하나에 고를 수 있는 사람 수
  roomsPerIpDay: 10,
  roomsPerDay: 2000, // 전체 하루 상한
  picksPerIpHour: 120, // 바꾸기도 센다. 한 와이파이에서 여럿이 고를 수 있어 넉넉히
  titleMax: 20,
  nickMax: 10,
};
