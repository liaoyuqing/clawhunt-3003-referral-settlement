// 接口桩（不访问网络）：两个页面只经这里拿数据，接 S3-MINI 后端时替换 fetchRewards /
// fetchStatement 两个函数体即可，页面与展示层不用改。mock 覆盖 4 种情况：
// pending_confirmation（待确认）、confirmed（已确认）、paid（已付款）、pending_confirmation + 负数冲回行。

import { REWARDS_MOCK, STATEMENTS_MOCK, SLOT_BY_SCENARIO } from '../mock/referral-mock';
import type { RewardListResp, Statement, DisputeResp } from '../types/referral';

export type ScenarioKey = keyof typeof SLOT_BY_SCENARIO;

export interface DisputePayload {
  statement_id: string;
  reason_code: string;
  detail: string;
}

/** 模拟 GET /api/v1/referral/rewards?slot=xxx */
export function fetchRewards(scenario: string): Promise<RewardListResp> {
  const slot = SLOT_BY_SCENARIO[scenario as ScenarioKey] || SLOT_BY_SCENARIO.pending;
  return Promise.resolve(REWARDS_MOCK[slot]);
}

/** 模拟 GET /api/v1/referral/statements/:id?slot=xxx */
export function fetchStatement(scenario: string): Promise<Statement> {
  const slot = SLOT_BY_SCENARIO[scenario as ScenarioKey] || SLOT_BY_SCENARIO.pending;
  return Promise.resolve(STATEMENTS_MOCK[slot]);
}

/** 模拟 POST /api/v1/referral/statements/:id/confirm */
export function confirmStatement(id: string): Promise<DisputeResp> {
  return Promise.resolve({ ok: true, message: '已确认，结算单 ' + id + ' 进入打款流程' });
}

/** 模拟 POST /api/v1/referral/statements/:id/dispute —— 服务端二次校验，前端校验只是第一道 */
export function submitDispute(payload: DisputePayload): Promise<DisputeResp> {
  if (!payload.detail || !payload.detail.trim()) {
    return Promise.resolve({ ok: false, message: '异议说明不能为空' });
  }
  return Promise.resolve({ ok: true, message: '异议已提交，客服会在 1 个工作日内联系你' });
}