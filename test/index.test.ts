import { stringSchema } from "@lucid-softworks/schema-primitives";
import {
  defineWorkflow,
  workflowNode,
} from "@lucid-softworks/workflow-builder";
import { defineTask } from "@lucid-softworks/workflow-task";
import { describe, expect, it } from "vitest";

import { compileWorkflow, WorkflowGraphError } from "../src/index.js";

const task = (id: string) =>
  workflowNode(
    defineTask({
      id,
      input: stringSchema(),
      output: stringSchema(),
      run: (value) => value,
    }),
  );

describe("compileWorkflow", () => {
  it("creates stable parallel layers and fingerprints", () => {
    const a = task("a");
    const b = task("b");
    const c = { ...task("c"), dependencies: ["a", "b"] };
    const compiled = compileWorkflow(defineWorkflow("flow", [a, b, c]));
    expect(
      compiled.layers.map((layer) => layer.map((node) => node.id)),
    ).toEqual([["a", "b"], ["c"]]);
    expect(compiled.nodes.get("c")).toBe(c);
    expect(compiled.fingerprint).toContain('"id":"flow"');
    expect(compileWorkflow(defineWorkflow("flow", [a, b, c])).fingerprint).toBe(
      compiled.fingerprint,
    );
  });

  it("rejects duplicates, missing dependencies, and cycles", () => {
    const a = task("a");
    expect(() => compileWorkflow(defineWorkflow("x", [a, a]))).toThrow(
      "Duplicate workflow task",
    );
    expect(() =>
      compileWorkflow(
        defineWorkflow("x", [{ ...a, dependencies: ["missing"] }]),
      ),
    ).toThrow("Unknown dependency");
    expect(() =>
      compileWorkflow(
        defineWorkflow("x", [
          { ...task("a"), dependencies: ["b"] },
          { ...task("b"), dependencies: ["a"] },
        ]),
      ),
    ).toThrow("contains a cycle");
    expect(new WorkflowGraphError("test").name).toBe("WorkflowGraphError");
  });
});
