import { players } from '../pitch';

const roster = new Map(players.map(player => [player.id, player]));
const positions = ['GK', 'LB', 'CB', 'CB', 'RB', 'CM', 'DM', 'CM', 'LW', 'RW', 'ST'] as const;
export const SIDE_SIZE = positions.length;
const badges = [1, 3, 4, 5, 2, 8, 6, 14, 11, 10, 9];

const selections = [
  { id: 'barca', name: '바르셀로나', short: 'BAR', color: '#ff87ac', base: '#24396e', icon: 'tiger', ids: ['raya', 'mendes', 'vandijk', 'kim', 'hakimi', 'pedri', 'rodri', 'vitinha', 'neymar', 'messi', 'lewandowski'], names: ['라야', '멘데스', '반 다이크', '김민재', '하키미', '페드리', '로드리', '비티냐', '네이마르', '메시', '레반도프스키'] },
  { id: 'madrid', name: '레알 마드리드', short: 'RMA', color: '#f6f2dd', base: '#504966', icon: 'crown', ids: ['courtois', 'gabriel', 'saliba', 'dias', 'kimmich', 'modric', 'rice', 'bellingham', 'vinicius', 'ronaldo', 'mbappe'], names: ['쿠르투아', '마갈량이스', '살리바', '디아스', '키미히', '모드리치', '라이스', '벨링엄', '비니시우스', '호날두', '음바페'] },
] as const;

export const teams = selections.map(team => ({
  ...team,
  lineup: team.ids.map((id, index) => ({ ...roster.get(id)!, shortName: team.names[index], role: positions[index], number: badges[index] })),
}));
export type Team = typeof teams[number];
