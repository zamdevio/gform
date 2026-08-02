import { describe, expect, it } from "vitest";
import { getPolicy, resolveBatchOverrides } from "../policies.js";

describe("resolveBatchOverrides", () => {
  it("applies form headed starter when CLI/policy omit it", () => {
    const { overrides, sources } = resolveBatchOverrides({
      cli: {},
      explicit: {},
      form: { headed: true },
    });
    expect(overrides.headed).toBe(true);
    expect(sources.headed).toBe("form.yaml");
    expect(overrides.repeat).toBe(1);
    expect(sources.repeat).toBe("default");
  });

  it("lets --headed beat form.yaml", () => {
    const { overrides, sources } = resolveBatchOverrides({
      cli: { headed: true },
      explicit: { headed: true },
      form: { headed: false },
    });
    expect(overrides.headed).toBe(true);
    expect(sources.headed).toBe("--headed");
  });

  it("lets policy beat form starters", () => {
    const { overrides, sources } = resolveBatchOverrides({
      policy: getPolicy("demo"),
      cli: { policy: "demo" },
      explicit: {},
      form: { headed: false, repeat: 9 },
    });
    expect(overrides.headed).toBe(true);
    expect(sources.headed).toBe("policy demo");
    expect(overrides.repeat).toBe(1);
    expect(sources.repeat).toBe("policy demo");
  });

  it("applies form repeat starter when unset on CLI/policy", () => {
    const { overrides, sources } = resolveBatchOverrides({
      cli: {},
      explicit: {},
      form: { headed: false, repeat: 10 },
    });
    expect(overrides.repeat).toBe(10);
    expect(sources.repeat).toBe("form.yaml");
  });

  it("lets --repeat beat form and policy", () => {
    const { overrides, sources } = resolveBatchOverrides({
      policy: getPolicy("load"),
      cli: { repeat: 3, policy: "load" },
      explicit: { repeat: true },
      form: { headed: false, repeat: 99 },
    });
    expect(overrides.repeat).toBe(3);
    expect(sources.repeat).toBe("--repeat");
    expect(sources.concurrency).toBe("policy load");
    expect(overrides.concurrency).toBe(5);
  });
});
