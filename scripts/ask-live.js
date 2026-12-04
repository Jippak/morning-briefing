// 시연용: 페이지의 "Claude에게 지금 묻기" 버튼이 GitHub에서 이 파일을 돌린다.
// 받은 값(id, 모델, 용도)을 엄격히 확인하고, Claude에게 한 번 묻고, 답과 쓴 양을 live 가지의 r/<id>.json 으로 올린다.
import { execFileSync } from 'node:child_process';
import { ROOT } from '../src/util.js';
import { askOne, loadTable, ASK_MODELS, PURPOSES } from '../src/recommend.js';

const id = process.env.ASK_ID || '';
const model = process.env.ASK_MODEL || '';
const purpose = process.env.ASK_PURPOSE || '';
const ok = /^[a-f0-9]{16}$/.test(id) && ASK_MODELS.some((m) => m.key === model) && PURPOSES.some((p) => p.key === purpose);
if (!ok) { console.error('받은 값이 올바르지 않아요.'); process.exit(1); }

process.env.AI = 'claude';
let result;
if (process.env.OVER_LIMIT === '1') result = { error: '오늘 시연 횟수를 다 썼어요. 내일 다시 눌러 주세요.' };
else {
  try {
    result = await askOne(loadTable(), model, purpose);
  } catch (e) {
    result = { error: 'Claude를 부르다 멈췄어요: ' + e.message };
  }
}
result = { id, model, purpose, at: new Date().toISOString(), ...result };
console.log(result.error ? '실패: ' + result.error : `답 도착: 입력 ${result.input} 토큰, 출력 ${result.output} 토큰`);

// 결과 파일 하나만 든 가지로 올린다 (작업 폴더는 건드리지 않는다)
const git = (args, input) => execFileSync('git', args, { cwd: ROOT, input }).toString().trim();
const who = { GIT_AUTHOR_NAME: 'Jippak', GIT_AUTHOR_EMAIL: '358983604+Jippak@users.noreply.github.com', GIT_COMMITTER_NAME: 'Jippak', GIT_COMMITTER_EMAIL: '358983604+Jippak@users.noreply.github.com' };
const blob = git(['hash-object', '-w', '--stdin'], JSON.stringify(result));
const sub = git(['mktree'], `100644 blob ${blob}\t${id}.json\n`);
const tree = git(['mktree'], `040000 tree ${sub}\tr\n`);
const commit = execFileSync('git', ['commit-tree', tree, '-m', '시연 답'], { cwd: ROOT, env: { ...process.env, ...who } }).toString().trim();
execFileSync('git', ['push', '--force', '--quiet', 'origin', `${commit}:refs/heads/live`], { cwd: ROOT, stdio: 'inherit' });
