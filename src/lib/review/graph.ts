export interface GraphNode {
  id: string;
  layer: number;
  x: number;
  y: number;
}
export interface GraphEdge {
  from: string;
  to: string;
}
export interface GraphLayout {
  nodes: GraphNode[];
  edges: GraphEdge[];
  width: number;
  height: number;
}

/**
 * Layered layout: what a claim rests on sits below it, so the document’s conclusion
 * rises to the top. Claims linked to nothing are left out.
 */
export function layoutGraph(
  claims: { id: string; dependsOn: string[] }[],
  size = { column: 76, row: 92, pad: 34 },
): GraphLayout {
  const known = new Set(claims.map((c) => c.id));
  const below = new Map(
    claims.map((c) => [c.id, c.dependsOn.filter((d) => known.has(d) && d !== c.id)]),
  );

  const depth = new Map<string, number>();
  const visiting = new Set<string>();
  const edges: GraphEdge[] = [];
  const visit = (id: string): number => {
    const cached = depth.get(id);
    if (cached !== undefined) return cached;
    visiting.add(id);
    let level = 0;
    for (const dep of below.get(id)!) {
      if (visiting.has(dep)) continue; // a circular argument: drop the edge that closes it
      level = Math.max(level, visit(dep) + 1);
      edges.push({ from: dep, to: id });
    }
    visiting.delete(id);
    depth.set(id, level);
    return level;
  };
  claims.forEach((c) => visit(c.id));

  const linked = new Set(edges.flatMap((e) => [e.from, e.to]));
  const layers: string[][] = [];
  for (const c of claims) {
    if (linked.has(c.id)) (layers[depth.get(c.id)!] ??= []).push(c.id);
  }
  if (!layers.length) return { nodes: [], edges: [], width: 0, height: 0 };

  const near = new Map<string, string[]>();
  for (const { from, to } of edges) {
    near.set(from, [...(near.get(from) ?? []), to]);
    near.set(to, [...(near.get(to) ?? []), from]);
  }
  const widest = Math.max(...layers.map((l) => l.length));
  const x = new Map<string, number>();
  const place = () => {
    for (const layer of layers) {
      const indent = (widest - layer.length) / 2;
      layer.forEach((id, i) => x.set(id, indent + i));
    }
  };
  place();
  for (let sweep = 0; sweep < 6; sweep++) {
    for (const layer of sweep % 2 ? [...layers].reverse() : layers) {
      const centre = new Map(
        layer.map((id) => {
          const around = near.get(id)!;
          return [id, around.reduce((sum, n) => sum + x.get(n)!, 0) / around.length];
        }),
      );
      layer.sort((a, b) => centre.get(a)! - centre.get(b)!);
      place();
    }
  }

  const top = layers.length - 1;
  return {
    nodes: layers.flatMap((layer, level) =>
      layer.map((id) => ({
        id,
        layer: level,
        x: size.pad + x.get(id)! * size.column,
        y: size.pad + (top - level) * size.row,
      })),
    ),
    edges,
    width: size.pad * 2 + (widest - 1) * size.column,
    height: size.pad * 2 + top * size.row,
  };
}
