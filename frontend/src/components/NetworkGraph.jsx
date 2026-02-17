import React, { useMemo, useRef, useCallback } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import { useNavigate } from 'react-router-dom';

const NetworkGraph = ({ caseData, investigations = [], evidence = [] }) => {
    const navigate = useNavigate();
    const graphRef = useRef();

    // Transform data into graph format
    const graphData = useMemo(() => {
        if (!caseData) return { nodes: [], links: [] };

        const nodes = [];
        const links = [];

        // 1. Central Case Node
        nodes.push({
            id: `case-${caseData.id}`,
            type: 'case',
            label: caseData.title,
            val: 20, // Size
            color: '#0ea5e9', // cyan-500
            details: caseData
        });

        // 2. Investigation Nodes
        investigations.forEach(inv => {
            const isSuspect = inv.is_suspect;
            nodes.push({
                id: `inv-${inv.id}`,
                type: 'investigation',
                label: inv.query_value,
                val: 10,
                color: isSuspect ? '#ef4444' : (inv.status === 'COMPLETED' ? '#10b981' : '#f59e0b'), // red / emerald / amber
                details: inv
            });

            // Link to Case
            links.push({
                source: `case-${caseData.id}`,
                target: `inv-${inv.id}`,
                color: '#334155' // slate-700
            });
        });

        // 3. Evidence Nodes
        evidence.forEach(ev => {
            nodes.push({
                id: `ev-${ev.id}`,
                type: 'evidence',
                label: ev.title,
                val: 5,
                color: '#a855f7', // purple-500
                details: ev
            });

            // Link to Investigation or Case
            if (ev.investigation_id) {
                // Verify inv exists in current set (it should, but safety first)
                if (investigations.find(inv => inv.id === ev.investigation_id)) {
                    links.push({
                        source: `inv-${ev.investigation_id}`,
                        target: `ev-${ev.id}`,
                        color: '#475569' // slate-600
                    });
                } else {
                    // Fallback to case link if inv missing
                    links.push({
                        source: `case-${caseData.id}`,
                        target: `ev-${ev.id}`,
                        color: '#475569'
                    });
                }
            } else {
                links.push({
                    source: `case-${caseData.id}`,
                    target: `ev-${ev.id}`,
                    color: '#475569'
                });
            }
        });

        return { nodes, links };
    }, [caseData, investigations, evidence]);

    // Handle node clicks
    const handleNodeClick = useCallback(node => {
        if (node.type === 'investigation') {
            navigate(`/investigations/${node.details.id}`);
        }
        // Could expand for evidence preview later
        if (node.type === 'case') {
            // Zoom to fit or show case details? currently acts as anchor
            graphRef.current.zoomToFit(400);
        }
    }, [navigate]);

    // Custom Node Rendering
    const nodeCanvasObject = useCallback((node, ctx, globalScale) => {
        const label = node.label;
        const fontSize = 12 / globalScale;

        // Draw Circle
        ctx.beginPath();
        const r = Math.sqrt(node.val) * 2;
        ctx.arc(node.x, node.y, r, 0, 2 * Math.PI, false);
        ctx.fillStyle = node.color;

        // Add glow for suspect/case
        if (node.type === 'case' || (node.type === 'investigation' && node.details.is_suspect)) {
            ctx.shadowBlur = 15;
            ctx.shadowColor = node.color;
        } else {
            ctx.shadowBlur = 0;
        }

        ctx.fill();

        // Reset Shadow for text
        ctx.shadowBlur = 0;

        // Draw Text Label
        ctx.font = `${fontSize}px Sans-Serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.fillText(label, node.x, node.y + r + fontSize);

        // Optional: Draw icon inside? (Too complex for canvas fast render without pre-loaded images. simple circle is cleaner)
    }, []);

    return (
        <div className="w-full h-[600px] border border-white/10 rounded-xl overflow-hidden bg-slate-950 relative">
            <div className="absolute top-4 left-4 z-10 bg-slate-900/80 p-3 rounded-lg border border-white/5 backdrop-blur-sm text-xs">
                <h4 className="font-bold text-slate-300 mb-2">Network Legend</h4>
                <div className="flex items-center gap-2 mb-1">
                    <span className="w-3 h-3 rounded-full bg-cyan-500"></span> <span className="text-slate-400">Case File</span>
                </div>
                <div className="flex items-center gap-2 mb-1">
                    <span className="w-3 h-3 rounded-full bg-red-500 shadow-[0_0_5px_rgba(239,68,68,0.5)]"></span> <span className="text-slate-400">Suspect</span>
                </div>
                <div className="flex items-center gap-2 mb-1">
                    <span className="w-3 h-3 rounded-full bg-emerald-500"></span> <span className="text-slate-400">Completed Inv.</span>
                </div>
                <div className="flex items-center gap-2 mb-1">
                    <span className="w-3 h-3 rounded-full bg-purple-500"></span> <span className="text-slate-400">Evidence</span>
                </div>
                <p className="mt-2 text-[10px] text-slate-500 italic">Drag nodes to rearrange • Scroll to zoom</p>
            </div>

            <ForceGraph2D
                ref={graphRef}
                graphData={graphData}
                nodeLabel="label"
                nodeColor="color"
                nodeCanvasObject={nodeCanvasObject}
                linkColor="color"
                backgroundColor="#020617" // slate-950
                onNodeClick={handleNodeClick}
                cooldownTicks={100}
                onEngineStop={() => graphRef.current.zoomToFit(400)}
            />
        </div>
    );
};

export default NetworkGraph;
