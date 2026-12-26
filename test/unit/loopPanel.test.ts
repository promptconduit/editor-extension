import { describe, it, expect } from "vitest";
import { costEventsFrom, parseEnvelopeV2 } from "../../src/envelope";
import { ConversationStore } from "../../src/state";
import { buildLoopPanelState } from "../../src/loopPanel/viewModel";
import { renderApp, loopSvg } from "../../webview/loopPanel/render";
import { S, lines } from "../fixtures/blogPrompt";

// Feed the real blog-post fixture through the same path as the extension:
// every envelope to recordEnvelope, every cost event to recordEvent.
function storeWithBlog(): ConversationStore {
  const store = new ConversationStore();
  for (const l of lines()) {
    const env = parseEnvelopeV2(l);
    if (!env) continue;
    store.recordEnvelope(env);
    for (const ev of costEventsFrom(env)) store.recordEvent(ev);
  }
  store.setPinnedKey(S);
  return store;
}

describe("buildLoopPanelState", () => {
  it("shows the newest priced prompt while following latest", () => {
    const s = buildLoopPanelState(storeWithBlog(), { followLatest: true });
    expect(s.session?.key).toBe(S);
    expect(s.selectedPromptId).toBe("p-next");
    expect(s.session?.prompts.map((p) => p.id)).toEqual(["p-next", "p-blog", "p-ci"]);
  });

  it("keeps a picked prompt and builds its ledger and advice", () => {
    const s = buildLoopPanelState(storeWithBlog(), { followLatest: false, promptId: "p-blog" });
    expect(s.selectedPromptId).toBe("p-blog");
    expect(s.ledger?.roundTrips).toBe(8);
    const ids = s.advice.map((a) => a.id);
    expect(ids).toContain("fewer-round-trips");
    expect(ids).toContain("after-prompt-wake");
    // Guide links are UTM-tagged coaching articles.
    expect(s.advice.find((a) => a.id === "fewer-round-trips")?.guideUrl).toMatch(
      /^https:\/\/promptconduit\.dev\/coaching\/batch-tool-calls\?utm_source=extension/,
    );
    expect(s.session?.opening?.firstCallContext).toBeGreaterThan(0);
  });
});

describe("renderApp", () => {
  it("explains where the money went for the blog prompt", () => {
    const html = renderApp(buildLoopPanelState(storeWithBlog(), { followLatest: false, promptId: "p-blog" }));
    expect(html).toContain("$0.70 for this prompt.");
    expect(html).toContain("re-reading the conversation");
    expect(html).toContain("What would have made this cheaper");
    expect(html).toContain("Charged after the prompt finished");
    expect(html).toContain("after the prompt ended");
    // Prompt text is escaped into the picker.
    expect(html).toContain("publish the blog post");
    // No inline style attributes: the webview CSP blocks them.
    expect(html).not.toMatch(/\sstyle="/);
  });

  it("says a prompt is unpriced instead of free", () => {
    const render = (unpriced: (i: number) => boolean) => {
      const store = new ConversationStore();
      let i = 0;
      for (const l of lines()) {
        const env = parseEnvelopeV2(l);
        if (!env) continue;
        const requests = (env.enrichments.cost as { requests?: Record<string, unknown>[] } | undefined)?.requests ?? [];
        for (const r of requests) {
          if (unpriced(i++)) Object.assign(r, { model: "new-model", model_priced: false, usd: {} });
        }
        store.recordEnvelope(env);
        for (const ev of costEventsFrom(env)) store.recordEvent(ev);
      }
      store.setPinnedKey(S);
      return renderApp(buildLoopPanelState(store, { followLatest: false, promptId: "p-blog" }));
    };
    const none = render(() => true);
    expect(none).toContain("The cost of this prompt is unknown");
    expect(none).toContain("session <b>unpriced</b>");
    // The cost axis still starts at $0.00.
    expect(none.replace(/<svg[\s\S]*?<\/svg>/g, "")).not.toMatch(/\$0\.00/);
    expect(none).toMatch(/class="fg b">unpriced</);
    expect(none).not.toContain("NaN");

    const some = render((i) => i % 2 === 0);
    expect(some).toMatch(/At least \$0\.\d\d for this prompt\. \d of its 8 round-trips/);
  });

  it("escapes prompt text", () => {
    const store = storeWithBlog();
    const s = buildLoopPanelState(store, { followLatest: false, promptId: "p-blog" });
    s.promptText = `<img src=x onerror=alert(1)>`;
    expect(renderApp(s)).not.toContain("<img src=x");
  });

  it("draws one column per call, wake-up last", () => {
    const s = buildLoopPanelState(storeWithBlog(), { followLatest: false, promptId: "p-blog" });
    const { svg } = loopSvg(s.ledger!);
    expect(svg.match(/class="col"/g)).toHaveLength(9);
    expect(svg).toContain("Bash");
  });
});
