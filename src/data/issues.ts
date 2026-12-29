// A rerun can change one week's ranking. Only keep commentary for the
// selection we actually reviewed, and regenerate the lead for changed issues.
const openingWeek=["call-center-ai-metrics 322", "ai-site-scheduling 222", "ap-ar-ops-agent 222", "campaign-localization-workflow-ai 222", "tier-2-3-bottleneck-finder 222"];
const decemberLeaders=["fincontent-review-queue 323", "proof-of-value-proposal-drafter 332", "agent-build-permit-check 223", "call-center-ai-metrics 322", "dc-grid-delay-check 232"];
export const issues: Record<string, { title:string; lead:string; takeaway:string; ranked:string[]; comparePrevious?:boolean }> = {
  '2026-W52': {ranked:decemberLeaders,comparePrevious:true,
    title:'AI가 멈춘 자리에서 찾은 사업 기회',
    lead:'금융 광고를 빠르게 만들어도 법무팀의 승인을 기다려야 합니다. 고객의 요금 이의 신청을 자동으로 처리하다가 예외가 생기면 누군가는 규칙을 다시 써야 합니다.',
    takeaway:'이번 호의 상위 다섯 개는 지난 호와 같습니다. 새로 선별한 자료에서는 자동화가 멈춘 뒤 사람이 개입하는 순간을 살펴보세요. 검토할 순서를 정하고, 반복되는 예외를 모으고, 판단 근거를 남기는 일에서 작은 제품을 시작할 수 있습니다.',
  },
  '2026-W51': {ranked:decemberLeaders,
    title:'영업 제안과 콘텐츠 승인 사이의 빈틈',
    lead:'이번 호에서는 금융 콘텐츠 검토와 고객별 투자 효과를 설명하는 제안서가 나란히 8점을 받았습니다. 두 작업 모두 기존 문서 옆에서 시작할 수 있습니다.',
    takeaway:'담당자가 마지막으로 되돌려 받은 초안을 떠올리게 해 보세요. 다음 단계로 넘어가려면 어느 숫자나 문장을 다시 확인해야 했는지부터 묻는 것이 좋습니다.',
  },
  '2026-W50': {ranked:openingWeek,
    title:'한 사람이 다룰 수 있는 업무의 크기',
    lead:'콜센터의 AI 성과를 세 가지 지표로 정리하는 아이디어가 첫 번째에 올랐습니다. 건설 공정표와 회계 전표, 지역별 캠페인에도 반복해서 확인해야 하는 부분이 있습니다.',
    takeaway:'매주 여는 회의에서 쓰는 문서 한 장을 골라보세요. 누가 어떤 숫자를 다시 계산하고, 어느 부분 때문에 결정을 다음 회의로 미루는지 질문해 보세요.',
  },
};
