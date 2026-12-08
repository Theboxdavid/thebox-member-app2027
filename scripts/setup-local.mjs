import {copyFileSync,existsSync,mkdirSync} from 'node:fs';
mkdirSync('.local',{recursive:true});
for(const name of ['seed-members','teacher-accounts','teacher-seed','test-member','reviewed-roster']) {
 const target=`worker/${name}.json`;
 if(!existsSync(target))copyFileSync(`worker/${name}.example.json`,target);
}
console.log('Local data files prepared. Existing data was preserved.');

