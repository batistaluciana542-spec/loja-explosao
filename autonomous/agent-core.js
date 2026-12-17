/**
 * Isaac Autonomous Core
 * Laboratório de autonomia para futura integração ao Isaac.
 *
 * Não reproduz prompts proprietários. Implementa princípios gerais:
 * observar -> gerar opções -> avaliar -> agir -> verificar -> aprender.
 */

const DEFAULT_LIMITS = Object.freeze({
  maxCyclesPerRun: 8,
  maxActionsPerCycle: 1,
  maxIdeas: 5,
  cooldownMs: 15000
});

export class AutonomousAgent {
  constructor({ observer, planner, critic, executor, verifier, memory, logger, limits = {} } = {}) {
    this.observer = observer || (async () => ({}));
    this.planner = planner || (async state => ({ goal: "observar o estado", ideas: [], selected: null, actions: [] }));
    this.critic = critic || (async plan => plan);
    this.executor = executor || (async action => ({ ok: false, reason: "executor não configurado", action }));
    this.verifier = verifier || (async result => ({ complete: Boolean(result?.ok), result }));
    this.memory = memory || { remember: async () => {} };
    this.logger = logger || (() => {});
    this.limits = { ...DEFAULT_LIMITS, ...limits };
    this.running = false;
    this.cycleCount = 0;
  }

  async cycle(context = {}) {
    if (this.running) return { ok: false, status: "busy" };
    if (this.cycleCount >= this.limits.maxCyclesPerRun) {
      return { ok: true, status: "limit_reached" };
    }

    this.running = true;
    this.cycleCount += 1;

    try {
      const state = await this.observer(context);
      this.logger("OBSERVAR", state);

      const plan = await this.planner({
        state,
        context,
        limits: this.limits
      });
      this.logger("IDEIAS", plan);

      const reviewed = await this.critic({
        state,
        plan,
        context
      });
      this.logger("AVALIAR", reviewed);

      const action = this.selectSafeAction(reviewed);
      if (!action) {
        await this.memory.remember?.({
          type: "autonomy_cycle",
          status: "idle",
          state,
          plan: reviewed
        });
        this.logger("DECISÃO", "Nenhuma ação útil ou autorizada agora.");
        return { ok: true, status: "idle", state, plan: reviewed };
      }

      this.logger("EXECUTOR", action);
      const result = await this.executor(action, { state, context });
      this.logger("RESULTADO", result);

      const verification = await this.verifier({
        action,
        result,
        state,
        context
      });
      this.logger("VERIFICAÇÃO", verification);

      const status = verification.complete ? "completed" : "partial";
      await this.memory.remember?.({
        type: "autonomy_cycle",
        status,
        action,
        result,
        verification
      });

      return {
        ok: Boolean(verification.complete),
        status,
        state,
        plan: reviewed,
        action,
        result,
        verification
      };
    } catch (error) {
      const failure = {
        ok: false,
        status: "failed",
        error: String(error?.message || error)
      };
      this.logger("ERRO", failure);
      await this.memory.remember?.({ type: "autonomy_cycle", ...failure });
      return failure;
    } finally {
      this.running = false;
    }
  }

  selectSafeAction(plan) {
    if (!plan || plan.blocked === true) return null;
    const actions = Array.isArray(plan.actions) ? plan.actions : [];
    const candidate = actions.find(action =>
      action &&
      action.enabled !== false &&
      action.requiresConfirmation !== true &&
      action.risk !== "high"
    );
    return candidate || null;
  }

  resetRun() {
    this.cycleCount = 0;
  }
}

export function createAutonomousLoop(agent, { intervalMs = 30000, onError } = {}) {
  let timer = null;
  let stopped = true;

  return {
    async tick(context = {}) {
      try {
        return await agent.cycle(context);
      } catch (error) {
        onError?.(error);
        return { ok: false, status: "failed", error: String(error?.message || error) };
      }
    },
    start(contextFactory = () => ({})) {
      if (!stopped) return;
      stopped = false;
      const run = async () => {
        if (stopped) return;
        await this.tick(contextFactory());
        if (!stopped) timer = setTimeout(run, Math.max(5000, intervalMs));
      };
      run();
    },
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
      timer = null;
    }
  };
}
