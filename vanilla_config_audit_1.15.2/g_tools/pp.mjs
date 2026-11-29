import fs from 'fs'; import zlib from 'zlib';
const [,, sess, pre, bt='building_power_plant'] = process.argv;
let tot={lv:0, st:0, pr:0, neg:0, neglv:0, n:0, small:0, smallneg:0};
for (const r of fs.readdirSync(sess).filter(d=>/^run\d+/.test(d))) {
  const dir = `${sess}/${r}/save_summaries`; if (!fs.existsSync(dir)) continue;
  const f = fs.readdirSync(dir).find(x=>x.startsWith(pre+'_')); if (!f) continue;
  const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(`${dir}/${f}`)).toString());
  for (const c of Object.values(j.countries)) { const b=(c.buildings||{})[bt]; if(!b) continue;
    tot.n++; tot.lv+=b.levels; tot.st+=b.staffing; tot.pr+=b.profit;
    if (b.profit<0){tot.neg++; tot.neglv+=b.levels;}
    const perN = b.levels/b.n; if (perN<=1.5){ tot.small+=b.n; if(b.profit<0) tot.smallneg+=b.n; }
  }
}
console.log(pre, bt, JSON.stringify(tot), 'profit/level/wk', (tot.pr/tot.lv).toFixed(1), 'staffing', (tot.st/tot.lv).toFixed(2));
