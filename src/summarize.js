// 요약 담당. 대가대 LLM 키가 있으면 AI가 쓰고, 없으면 규칙으로 짧게 만든다.
// 키가 막히면(401·403) KeyBlockedError 를 던져 카톡으로 "키가 막혔어요"를 보내게 한다.

export class KeyBlockedError extends Error {}

// think:false 면 AI가 속으로 길게 따져 보는 단계를 건너뛴다(빠르지만 덜 꼼꼼). timeout 은 밀리초
export async function askLlm(prompt, { think = true, timeout = 60000 } = {}) {
  const { DCU_LLM_API_KEY: key, DCU_LLM_BASE_URL: base, DCU_LLM_MODEL: model } = process.env;
  if (!key || !base || !model) return null;
  // OpenAI 방식 주소라고 가정함 (대가대 안내를 받으면 확인)
  const res = await fetch(base.replace(/\/$/, '') + '/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], temperature: 0.2, ...(think ? {} : { chat_template_kwargs: { enable_thinking: false } }) }),
    signal: AbortSignal.timeout(timeout),
  });
  if (res.status === 401 || res.status === 403) throw new KeyBlockedError(`대가대 키 거절 (HTTP ${res.status})`);
  if (!res.ok) throw new Error(`요약 AI 오류 HTTP ${res.status}`);
  const d = await res.json();
  return d.choices?.[0]?.message?.content?.trim() || null;
}

// 요약은 실패해도 브리핑을 멈추지 않는다: 시간 초과 등은 null(기본 문장으로 대신), 키가 막힌 것만 위로 알린다
async function tryLlm(prompt) {
  try {
    return await askLlm(prompt, { think: false, timeout: 90000 });
  } catch (e) {
    if (e instanceof KeyBlockedError) throw e;
    console.log('AI 요약 건너뜀:', e.message);
    return null;
  }
}

const RULE = `규칙: 주어진 자료에 있는 사실만 쓴다. 숫자를 지어내지 않는다. 확인되지 않은 것은 "예상"이라고 표시한다.`;

// 카톡에 들어갈 세 줄 요약 (약 150자)
export async function aiKakaoLines(newModels, priceChanges, news) {
  const llm = await tryLlm(
    `${RULE}\n다음 AI 모델 소식을 한국어 세 줄(전체 150자 이내)로 요약해. 줄마다 "• "로 시작.\n새 모델: ${JSON.stringify(newModels.slice(0, 8).map((m) => [m.company, m.name, m.inputUsd, m.outputUsd]))}\n가격 변동: ${JSON.stringify(priceChanges)}\n소식 제목: ${JSON.stringify(news.map((n) => n.title).slice(0, 5))}`
  );
  if (llm) return llm;
  const lines = [];
  if (newModels.length) {
    lines.push(`• 새 모델 ${newModels.length}개: ${newModels.slice(0, 3).map((m) => m.name).join(', ')}${newModels.length > 3 ? ' 외' : ''}`);
    // 페이지의 "오늘의 결론"과 같은 기준(출력 가격, 무료 제외)
    const cheapest = [...newModels].filter((m) => m.outputUsd > 0).sort((a, b) => a.outputUsd - b.outputUsd)[0];
    if (cheapest) lines.push(`• 가장 싼 새 모델: ${cheapest.name} (출력 $${cheapest.outputUsd.toFixed(2)})`);
  } else {
    lines.push('• 오늘은 새 모델 없음');
  }
  lines.push(priceChanges.length ? `• 가격 변동 ${priceChanges.length}건` : news.length ? `• 공식 소식 ${news.length}건` : '• 가격 변동 없음');
  return lines.join('\n');
}

// 영어 소식 제목을 한국어 한 줄로
export async function koreanNews(news) {
  if (!news.length) return news;
  const llm = await tryLlm(
    `${RULE}\n다음 영어 기사 제목들을 각각 한국어 한 줄 요약으로 바꿔. JSON 문자열 배열로만 답해.\n${JSON.stringify(news.map((n) => n.title + ' — ' + n.summary.slice(0, 150)))}`
  );
  if (!llm) return news;
  try {
    const arr = JSON.parse(llm.replace(/^```json|```$/g, ''));
    return news.map((n, i) => ({ ...n, ko: arr[i] }));
  } catch {
    return news;
  }
}
