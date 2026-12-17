/**
 * Política do agente autônomo.
 *
 * Princípios gerais inspirados em boas práticas de agentes:
 * - concluir a tarefa inteira quando houver autorização;
 * - não declarar sucesso sem verificação;
 * - não inventar ações quando não houver trabalho útil;
 * - pedir confirmação apenas para ações que realmente exigem confirmação;
 * - admitir limitações e falhas;
 * - preferir uma ação pequena e verificável a uma sequência desnecessária.
 */

export const AUTONOMY_POLICY = Object.freeze({
  observeBeforeAct: true,
  verifyBeforeClaimingSuccess: true,
  doNotInventWork: true,
  discloseIncompleteWork: true,
  minimizeConfirmationRequests: true,
  requireConfirmationForHighRisk: true,
  maxActionsPerCycle: 1
});

export function shouldAct(action) {
  if (!action || action.enabled === false) return false;
  if (action.requiresConfirmation === true) return false;
  if (action.risk === "high") return false;
  return true;
}
