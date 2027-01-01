// 견본 추첨에 쓰는 지어낸 이름과 그림
import { getLang } from '../../lib/ui.js';
const KO = '가온 가윤 강민 건우 규리 기범 나연 나윤 다온 다은 다인 단우 도경 도윤 도현 동하 라온 라희 로운 루아 리안 리원 민서 민재 민준 민지 보민 보윤 빛나 서아 서연 서우 서준 서진 서현 선우 성민 세아 세윤 소율 소윤 소은 솔 수민 수빈 수아 승우 승현 시온 시우 시윤 아라 아린 아윤 여름 연우 예나 예린 예빈 예준 온유 우빈 우주 유나 유빈 유주 유진 윤서 윤슬 윤아 윤호 은서 은우 은재 은채 이솔 이서 이안 재윤 재이 정우 준서 준우 지민 지아 지안 지우 지유 지율 지호 지훈 채원 채윤 태윤 하람 하린 하윤 하은 해솔 현우';
const EN = 'Abby Adam Aiden Alex Alice Amy Andy Anna April Ari Ash Ava Ben Beth Blake Brad Brook Caleb Cara Carl Casey Chloe Chris Clara Cole Cora Dale Dana Daisy Dean Drew Dylan Eddie Eli Ella Ellie Emma Eric Ethan Eva Evan Faith Finn Flora Fred Gail Gina Grace Grant Hank Hazel Henry Holly Hugo Ian Iris Isla Ivan Ivy Jack Jade Jake James Jane Jean Jess Joan Joe Joy Julia Kai Kate Kyle Leah Leo Liam Lily Lucy Luke Mara Max Mia Mila Nate Nina Noah Nora Oscar Owen Paul Piper Quinn Rose Ruby Ryan Sam Sara Theo Troy Zoe';
const svg = s => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#E6EDF6" d="M0 0h100v100H0z"/>' + s + '</svg>');
export const sample = () => { const ko = getLang() === 'ko'; return {
  people: (ko ? KO : EN).split(' ').map((name, i) => ({ id: 's' + i, name, team: null, color: ['#FFC21A', '#35A7FF', '#F2554A'][i * 3 / 100 | 0], score: 0 })),
  prizes: [
    { id: 's1', name: ko ? '간식 상자' : 'Snack box', qty: 5, img: svg('<path fill="#FFC21A" d="M18 40h64v46H18z"/><path fill="#F2A900" d="M14 28h72v16H14z"/><path fill="#F2554A" d="M45 28h10v58H45z"/><g fill="none" stroke="#F2554A" stroke-width="5"><ellipse cx="39" cy="20" rx="10" ry="8"/><ellipse cx="61" cy="20" rx="10" ry="8"/></g>') },
    { id: 's2', name: ko ? '텀블러' : 'Tumbler', qty: 3, img: svg('<rect x="33" y="24" width="34" height="64" rx="7" fill="#1FC45A"/><path fill="#17A84B" d="M33 46h34v16H33z"/><rect x="30" y="16" width="40" height="12" rx="5" fill="#0E2340"/><rect x="44" y="9" width="12" height="9" rx="3" fill="#2B4468"/>') },
    { id: 's3', name: ko ? '무선 이어폰' : 'Earbuds', qty: 1, img: svg('<g fill="#fff"><rect x="34" y="22" width="6" height="28" rx="3"/><rect x="60" y="22" width="6" height="28" rx="3"/><circle cx="37" cy="23" r="9"/><circle cx="63" cy="23" r="9"/></g><rect x="20" y="42" width="60" height="42" rx="17" fill="#2B4468"/><path fill="#1B3357" d="M20 56h60v4H20z"/><circle cx="50" cy="70" r="3" fill="#1FC45A"/>') },
  ] }; };
