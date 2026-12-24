// 사진 하나를 어떤 주소로 받을지 (화면과, HTML에 미리 받기를 적는 서버가 같은 주소를 써야 두 번 받지 않는다)
// 카카오 썸네일(130px)은 흐리고 원본은 화면에 비해 너무 커서, 카카오가 함께 두는 가로 600px 사진을 먼저 쓴다.
export function photoSources(p) {
  if (!p) return [];
  const mid = /^https:\/\/search\d*\.kakaocdn\.net\/argon\/130x130_85_c\//.test(p.thumb ?? '') ? p.thumb.replace('130x130_85_c', '600x0_65_wr') : null;
  return [mid, p.image, p.thumb].filter(Boolean);
}
