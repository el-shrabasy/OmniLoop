"""Add exact n8n nodes/connections and project docs to an existing Graphify AST graph."""
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
graph_path = Path(sys.argv[1])
graph = json.loads(graph_path.read_text())
workflow = json.loads((root / 'whole flow.json').read_text(encoding='utf-8-sig'))
graph['edges'] = graph.pop('edges', graph.pop('links', []))
graph['directed'] = True
graph['multigraph'] = True
graph['nodes'] = [n for n in graph['nodes'] if not n['id'].startswith(('n8n:', 'doc:'))]
graph['edges'] = [e for e in graph['edges'] if not e['source'].startswith(('n8n:', 'doc:')) and not e['target'].startswith(('n8n:', 'doc:'))]
ids = {n['name']: 'n8n:' + n['id'] for n in workflow['nodes']}
for node in workflow['nodes']:
    graph['nodes'].append({'id': ids[node['name']], 'label': node['name'], 'file_type': 'code', 'source_file': 'whole flow.json', 'source_location': 'node:' + node['id'], 'node_type': node['type'], '_origin': 'workflow-json'})
for source, ports in workflow['connections'].items():
    for connection_type, outputs in ports.items():
        for index, targets in enumerate(outputs):
            for target in targets:
                graph['edges'].append({'source': ids[source], 'target': ids[target['node']], 'relation': 'routes_to' if connection_type == 'main' else connection_type, 'context': f'{connection_type}:output:{index}', 'confidence': 'EXTRACTED', 'source_file': 'whole flow.json', 'weight': 1.0, '_origin': 'workflow-json'})
for path in [root / 'README.md', *sorted((root / 'docs').rglob('*.md'))]:
    relative = path.relative_to(root).as_posix()
    graph['nodes'].append({'id': 'doc:' + relative, 'label': relative, 'file_type': 'document', 'source_file': relative, '_origin': 'document-index'})
# These two links are exact generated-source relationships, not inferred architecture.
source = next((n['id'] for n in graph['nodes'] if n.get('source_file') == 'src/services/returns/returnWorkflow.ts' and n.get('label') == 'returnWorkflow.ts'), None)
if source:
    graph['edges'].append({'source': ids['RT: Prepare Return'], 'target': source, 'relation': 'embeds', 'confidence': 'EXTRACTED', 'source_file': 'scripts/generate-return-workflow.mjs', 'weight': 1.0})
node_ids = {node['id'] for node in graph['nodes']}
assert len(node_ids) == len(graph['nodes']), 'Duplicate graph nodes'
assert all(edge['source'] in node_ids and edge['target'] in node_ids for edge in graph['edges']), 'Dangling graph edge'
graph_path.write_text(json.dumps(graph, ensure_ascii=False, indent=2) + '\n')
print(f"Graph enriched: {len(graph['nodes'])} nodes, {len(graph['edges'])} edges; {len(workflow['nodes'])} workflow nodes included")
