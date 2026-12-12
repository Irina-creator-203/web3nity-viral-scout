import {existsSync,readFileSync} from 'node:fs';
const path='data/report.json';
const last=existsSync(path)?JSON.parse(readFileSync(path)).lastScan:null;
console.log('scan=' + (!last || Date.now()-Date.parse(last)>=72*3600000));
