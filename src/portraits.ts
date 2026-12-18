type Credit = [file: string, author?: string, license?: string, link?: string];
const credits: Record<string, Credit> = {
  bellingham: ['Jude_Bellingham_England_v_Ghana_23_June_2026-061_(cropped).jpg', 'Bryan Berlin / WikiPortraits'],
  bounou: ['Yassine_Bounou_Brazil_V_Morocco_13_June_2026-169.jpg'],
  bruno: ['Bruno_Fernandes_USMNT_v_Portugal_Mar_31_2026-27_(cropped).jpg'],
  courtois: ['Thibaut_Courtois_Belgium_v_USA_6_July_2026-076_(cropped).jpg'],
  debruyne: ['Kevin_De_Bruyne_USMNT_v_Belgium_Mar_28_2026-64_(cropped).jpg'],
  dembele: ['Ousmane_Dembele_France_v_Senegal_16_June_2026-341_(cropped).jpg', 'Bryan Berlin / WikiPortraits'],
  dias: ['Ruben_Dias_Croatia_v_Portugal_2_July_2026-228_(cropped).jpg'],
  gabriel: ['Gabriel_Magalhaes_Brazil_V_Morocco_13_June_2026-132_(cropped).jpg', 'Bryan Berlin / WikiPortraits'],
  haaland: ['Erling_Braut_Haaland_Norway.jpg', 'Jahrenvisuals', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
  hakimi: ['Achraf_Hakimi_Morocco_v_Norway_7_June_2026-32.jpg'],
  kane: ['Harry_Kane_England_v_Ghana_23_June_2026-219_(cropped).jpg', 'Bryan Berlin / WikiPortraits'],
  kangin: ['Lee_Kang-in_-_2022_(52551771501)_(cropped).jpg', 'Republic of Korea from Seoul, Republic of Korea'],
  kim: ['FC_Red_Bull_Salzburg_gegen_Bayern_München_(2025-01-06_Testspiel)_26.jpg', 'Werner100359'],
  kimmich: ['Joshua_Kimmich_Ecuador_v_Germany_25_June_2026-149.jpg', 'Bryan Berlin / WikiPortraits'],
  lewandowski: ['Robert_Lewandowski_NYCFC_v_Chicago_25_July_2026-383.jpg'],
  mbappe: ['Kylian_Mbappe_France_v_Senegal_16_June_2026-391_(cropped).jpg', 'Bryan Berlin / WikiPortraits'],
  mendes: ['Nuno_Mendes_Croatia_v_Portugal_2_July_2026-135_(cropped).jpg'],
  messi: ['Leo_Messi_Argentina_v_Egypt_7_July_2026-1.jpg'],
  modric: ['Luka_Modric_Croatia_v_Portugal_2_July_2026-055.jpg', 'Bryan Berlin / WikiPortraits'],
  neymar: ['Neymar_Junior_Brazil_V_Morocco_13_June_2026-40.jpg', 'Bryan Berlin / WikiPortraits'],
  olise: ['Michael_Olise_France_v_Senegal_16_June_2026-307_(cropped).jpg', 'Bryan Berlin / WikiPortraits'],
  pedri: ['Pedri_France_v_Spain_7.24.26-245.jpg'],
  raphinha: ['Raphinha_Brazil_V_Morocco_13_June_2026-133_(cropped).jpg'],
  raya: ['David_Raya_Argentina_v_Spain_19_July_2026-003_(cropped).jpg'],
  rice: ['Declan_Rice_England_v_Ghana_23_June_2026-150.jpg'],
  rodri: ['Rodri_Argentina_v_Spain_19_July_2026-187_(cropped).jpg'],
  ronaldo: ['Cristiano_Ronaldo_Croatia_v_Portugal_2_July_2026-075_(cropped).jpg', 'Bryan Berlin / WikiPortraits'],
  saka: ['Bukayo_Saka_England_v_Ghana_23_June_2026-057_(cropped).jpg'],
  salah: ['Mohamed_Salah_Argentina_v_Egypt_7_July_2026-163_(cropped).jpg', 'Bryan Berlin / WikiPortraits'],
  saliba: ['William_Saliba_France_v_Paraguay_4_July_2026-183.jpg'],
  son: ['Son_Heung-min_NYCFC_v_LAFC_17_October_2026-057.jpg'],
  vandijk: ['20160604_AUT_NED_8876_(cropped).jpg', 'Ailura', 'CC BY-SA 3.0 AT', 'https://creativecommons.org/licenses/by-sa/3.0/at/deed.en'],
  vinicius: ['Vinícius_Júnior_Brazil_V_Morocco_13_June_2026-207_(cropped).jpg', 'Bryan Berlin / WikiPortraits'],
  vitinha: ['Vitinha_Croatia_v_Portugal_2_July_2026-183.jpg'],
  wirtz: ['Florian_Wirtz_Ecuador_v_Germany_25_June_2026-181_(cropped).jpg'],
  yamal: ['Lamine_Yamal_France_v_Spain_7.24.26-142.jpg', 'Bryan Berlin / WikiPortraits'],
};

export function portraitCredit(id: string) {
  const [file, author = 'Bryan Berlin', license = 'CC BY-SA 4.0', link = 'https://creativecommons.org/licenses/by-sa/4.0/'] = credits[id];
  return { source: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}`, author, license, link };
}
