import { DependencyGraph } from "@lucid-softworks/dependency-graph";
import { stableJsonStringify } from "@lucid-softworks/stable-json-stringify";
import {
  type WorkflowDefinition,
  type WorkflowNode,
} from "@lucid-softworks/workflow-builder";

export type CompiledWorkflow = Readonly<{
  definition: WorkflowDefinition;
  fingerprint: string;
  layers: readonly (readonly WorkflowNode[])[];
  nodes: ReadonlyMap<string, WorkflowNode>;
}>;

export class WorkflowGraphError extends Error {
  override readonly name = "WorkflowGraphError";
}

/** Validates references and cycles before returning stable execution layers. */
export function compileWorkflow(
  definition: WorkflowDefinition,
): CompiledWorkflow {
  const nodes = new Map<string, WorkflowNode>();
  for (const node of definition.nodes) {
    if (nodes.has(node.id))
      throw new WorkflowGraphError(`Duplicate workflow task: ${node.id}`);
    nodes.set(node.id, node);
  }
  const graph = new DependencyGraph<string>(nodes.keys());
  for (const node of definition.nodes) {
    for (const dependency of node.dependencies) {
      if (!nodes.has(dependency))
        throw new WorkflowGraphError(
          `Unknown dependency "${dependency}" for task "${node.id}"`,
        );
      graph.addDependency(node.id, dependency);
    }
  }
  let ids: string[][];
  try {
    ids = graph.layers();
  } catch (cause) {
    throw new WorkflowGraphError("Workflow dependency graph contains a cycle", {
      cause,
    });
  }
  const fingerprint = stableJsonStringify({
    id: definition.id,
    nodes: definition.nodes.map((node) => ({
      // Stable fingerprints require a sorted dependency list.
      // eslint-disable-next-line unicorn/no-array-sort
      dependencies: [...node.dependencies].sort(),
      id: node.id,
    })),
  }) as string;
  return {
    definition,
    fingerprint,
    layers: ids.map((layer) =>
      layer.map((id) => nodes.get(id) as WorkflowNode),
    ),
    nodes,
  };
}
