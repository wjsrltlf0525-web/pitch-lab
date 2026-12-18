type Entry = [string, string, string, string, string, number, string?];
const entries: Entry[] = [
  ['mbappe', '킬리안 음바페', 'Kylian Mbappé', 'FR', 'ST', 97],
  ['haaland', '엘링 홀란', 'Erling Haaland', 'NO', 'ST', 96, '홀란드'],
  ['yamal', '라민 야말', 'Lamine Yamal', 'ES', 'RW', 97],
  ['messi', '리오넬 메시', 'Lionel Messi', 'AR', 'RW', 96],
  ['ronaldo', '크리스티아누 호날두', 'Cristiano Ronaldo', 'PT', 'ST', 95, '날두 CR7'],
  ['son', '손흥민', 'Son Heung-min', 'KR', 'LW', 94, '쏘니 Sonny'],
  ['kane', '해리 케인', 'Harry Kane', 'GB-ENG', 'ST', 97],
  ['bellingham', '주드 벨링엄', 'Jude Bellingham', 'GB-ENG', 'CAM', 96],
  ['vinicius', '비니시우스 주니오르', 'Vinícius Júnior', 'BR', 'LW', 95, '비니시우스 주니어 Vini'],
  ['salah', '모하메드 살라', 'Mohamed Salah', 'EG', 'RW', 95],
  ['dembele', '우스만 뎀벨레', 'Ousmane Dembélé', 'FR', 'RW', 96],
  ['raphinha', '하피냐', 'Raphinha', 'BR', 'LW', 95, '라피냐'],
  ['olise', '마이클 올리세', 'Michael Olise', 'FR', 'RW', 95],
  ['rodri', '로드리', 'Rodri', 'ES', 'CDM', 96],
  ['pedri', '페드리', 'Pedri', 'ES', 'CM', 95],
  ['vitinha', '비티냐', 'Vitinha', 'PT', 'CM', 95],
  ['rice', '데클런 라이스', 'Declan Rice', 'GB-ENG', 'CDM', 94, '데클란'],
  ['saka', '부카요 사카', 'Bukayo Saka', 'GB-ENG', 'RW', 94],
  ['neymar', '네이마르', 'Neymar', 'BR', 'LW', 94],
  ['lewandowski', '로베르트 레반도프스키', 'Robert Lewandowski', 'PL', 'ST', 94],
  ['bruno', '브루노 페르난데스', 'Bruno Fernandes', 'PT', 'CAM', 94, '브루노 페르난드스'],
  ['wirtz', '플로리안 비르츠', 'Florian Wirtz', 'DE', 'CAM', 94],
  ['modric', '루카 모드리치', 'Luka Modrić', 'HR', 'CM', 93],
  ['debruyne', '케빈 더 브라위너', 'Kevin De Bruyne', 'BE', 'CM', 94, '데 브라위너'],
  ['kimmich', '요주아 키미히', 'Joshua Kimmich', 'DE', 'CDM', 93],
  ['kangin', '이강인', 'Lee Kang-in', 'KR', 'CAM', 91],
  ['vandijk', '버질 반 다이크', 'Virgil van Dijk', 'NL', 'CB', 95, '판데이크 판다이크'],
  ['saliba', '윌리엄 살리바', 'William Saliba', 'FR', 'CB', 94],
  ['gabriel', '가브리엘 마갈량이스', 'Gabriel Magalhães', 'BR', 'CB', 94, '마갈레스'],
  ['kim', '김민재', 'Kim Min-jae', 'KR', 'CB', 92],
  ['hakimi', '아슈라프 하키미', 'Achraf Hakimi', 'MA', 'RB', 94],
  ['mendes', '누누 멘데스', 'Nuno Mendes', 'PT', 'LB', 94],
  ['dias', '후벵 디아스', 'Rúben Dias', 'PT', 'CB', 93],
  ['courtois', '티보 쿠르투아', 'Thibaut Courtois', 'BE', 'GK', 95],
  ['raya', '다비드 라야', 'David Raya', 'ES', 'GK', 93],
  ['bounou', '야신 부누', 'Yassine Bounou', 'MA', 'GK', 92, '보노'],
];

export const filters = [ ['ALL', '전체'], ['FW', '공격'], ['MF', '미드필더'], ['DF', '수비'], ['GK', '골키퍼'] ] as const;
export type Filter = typeof filters[number][0];
type Group = Exclude<Filter, 'ALL'>;
const countries: Record<string, [string, string]> = {
  FR: ['프랑스', '🇫🇷'], NO: ['노르웨이', '🇳🇴'], ES: ['스페인', '🇪🇸'], AR: ['아르헨티나', '🇦🇷'],
  PT: ['포르투갈', '🇵🇹'], KR: ['대한민국', '🇰🇷'], 'GB-ENG': ['잉글랜드', '🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}'],
  BR: ['브라질', '🇧🇷'], EG: ['이집트', '🇪🇬'], PL: ['폴란드', '🇵🇱'], DE: ['독일', '🇩🇪'],
  HR: ['크로아티아', '🇭🇷'], BE: ['벨기에', '🇧🇪'], NL: ['네덜란드', '🇳🇱'], MA: ['모로코', '🇲🇦'],
};
export const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\p{Diacritic}\s.-]/gu, '');
export const players = entries.map(([id, name, english, nation, position, rating, aliases]) => {
  const group: Group = position === 'GK' ? 'GK' : ['ST', 'RW', 'LW'].includes(position) ? 'FW' : ['CAM', 'CDM', 'CM'].includes(position) ? 'MF' : 'DF';
  const [country, flag] = countries[nation];
  return { id, name, english, country, flag, position, rating, group, search: normalize(`${name} ${english} ${country} ${aliases ?? ''}`) };
});
export type Player = typeof players[number];
