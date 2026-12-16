export function sample(username) {
  const first = Date.UTC(2025, 0, 1);
  const days = Array.from({length:365}, (_, i) => {
    const value = ((i * 211 + i * i * 41) % 103);
    const count = value < 31 ? 0 : 1 + value % 9;
    return { date: new Date(first + i * 86400000).toISOString().slice(0,10), contributionCount: count,
      contributionLevel: ['NONE','FIRST_QUARTILE','SECOND_QUARTILE','THIRD_QUARTILE','FOURTH_QUARTILE'][Math.ceil(count/2.25)] };
  });
  return { username, sample:true, asOf:days.at(-1).date, days, total:days.reduce((sum,d)=>sum+d.contributionCount,0),
    commits:702, prs:35, issues:12, stars:24, repos:18, languages:{TypeScript:47, JavaScript:24, Java:15, Python:10, CSS:4} };
}

export function streaks(days) {
  let longest = [], current = [], previous = [];
  for (const day of days) {
    if (day.contributionCount) {
      current.push(day.date);
      if (current.length > longest.length) longest = current.slice();
    } else {
      previous = current;
      current = [];
    }
  }
  return { longest, current:days.at(-1)?.contributionCount ? current : previous };
}

export function percentages(languages) {
  const entries = Object.entries(languages).filter(([,size])=>size>0).sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0]));
  if (entries.length > 6) entries.splice(5, Infinity, ['Other',entries.slice(5).reduce((sum,e)=>sum+e[1],0)]);
  const total = entries.reduce((sum,e)=>sum+e[1],0);
  const rows = entries.map(([name,size])=>({name, exact:size*100/total, percent:Math.floor(size*100/total)}));
  const remaining = 100 - rows.reduce((sum,e)=>sum+e.percent,0);
  for (const row of [...rows].sort((a,b)=>(b.exact-b.percent)-(a.exact-a.percent)).slice(0,remaining)) row.percent++;
  return rows;
}
