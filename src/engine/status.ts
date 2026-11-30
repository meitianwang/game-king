// ============================================================
// 状态层 —— 通用 Status 系统（docs/效果系统架构.md §3.1，迁移第 2a 步）
// 替换卡片专属 ad-hoc 字段：
//   CardInst.spellboundBy  → 怪兽身上的 { id:'sealed', sourceUid:陷阱uid }
//   CardInst.bindingTarget → 陷阱身上的 { id:'binding', refUid:怪兽uid }
//   CardInst.swordsTurns   → 死字段（从未被读写），直接删除
//   PlayerState.attackLockTurns  → 玩家身上的 { id:'attackLock', value:回合 }
//   PlayerState.crushVirusTurns  → 玩家身上的 { id:'crushVirus', value:回合 }
// 同 id 覆盖写入（stack:'replace' 语义），核心类型不再随卡池膨胀。
// ============================================================

export interface Status {
  /** 状态标识：'sealed' | 'binding' | 'attackLock' | 'crushVirus' | ... */
  id: string;
  /** 施加者卡 uid（如封印它的陷阱卡） */
  sourceUid?: number;
  /** 数值量（语义由 id 决定，如剩余回合数） */
  value?: number;
  /** 关联的另一张卡 uid（如 binding 陷阱封住的怪兽） */
  refUid?: number;
}

export interface StatusHolder {
  statuses: Status[];
}

export function getStatus(h: StatusHolder, id: string): Status | undefined {
  return h.statuses.find(s => s.id === id);
}

export function hasStatus(h: StatusHolder, id: string): boolean {
  return h.statuses.some(s => s.id === id);
}

/** 状态数值（无此状态或无数值时返回 0） */
export function statusValue(h: StatusHolder, id: string): number {
  return getStatus(h, id)?.value ?? 0;
}

/** 写入状态：同 id 覆盖（replace） */
export function setStatus(h: StatusHolder, s: Status): void {
  const i = h.statuses.findIndex(x => x.id === s.id);
  if (i >= 0) h.statuses[i] = s;
  else h.statuses.push(s);
}

export function removeStatus(h: StatusHolder, id: string): void {
  const i = h.statuses.findIndex(x => x.id === id);
  if (i >= 0) h.statuses.splice(i, 1);
}

/** 回合倒数：value>0 时 -1，减到零即移除状态。
 *  返回 true = 本次刚好到期（归零），用于触发到期副作用（如护封剑销毁）。 */
export function tickStatus(h: StatusHolder, id: string): boolean {
  const s = getStatus(h, id);
  if (!s) return false;
  const v = s.value ?? 0;
  if (v <= 0) return false;
  if (v === 1) { removeStatus(h, id); return true; }
  s.value = v - 1;
  return false;
}
