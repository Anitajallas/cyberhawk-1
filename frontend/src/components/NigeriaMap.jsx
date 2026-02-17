import React, { useState } from 'react';
import { ComposableMap, Geographies, Geography, ZoomableGroup } from 'react-simple-maps';
import { scaleQuantile } from 'd3-scale';
import { Tooltip } from 'react-tooltip';
import 'react-tooltip/dist/react-tooltip.css';

const geoUrl = "https://code.highcharts.com/mapdata/countries/ng/ng-all.topo.json";

const NigeriaMap = ({ data = {} }) => {
    const [tooltipContent, setTooltipContent] = useState("");

    // Prepare data domain for scaling (ensure we have numbers)
    const dataValues = Object.values(data).filter(v => typeof v === 'number');

    // Default color scale ranges
    const colorRange = [
        "#334155", // slate-700 (Low)
        "#7c3aed", // violet-600 (Medium)
        "#dc2626", // red-600 (High)
        "#b91c1c"  // red-700 (Critical)
    ];

    const colorScale = scaleQuantile()
        .domain(dataValues.length > 0 ? dataValues : [0, 100])
        .range(colorRange);

    return (
        <div className="w-full h-full bg-slate-900 rounded-lg relative overflow-hidden flex items-center justify-center">
            <ComposableMap
                projection="geoMercator"
                projectionConfig={{
                    scale: 3500,
                    center: [8.6753, 9.0820]
                }}
                className="w-full h-full"
                style={{ width: "100%", height: "100%" }}
            >
                <ZoomableGroup zoom={1} maxZoom={4} minZoom={0.5}>
                    <Geographies geography={geoUrl}>
                        {({ geographies }) =>
                            geographies.map((geo) => {
                                // Handles various topojson property naming conventions
                                const stateName = geo.properties.state || geo.properties.name || geo.properties.NAME_1;
                                const count = data[stateName] || 0;

                                return (
                                    <Geography
                                        key={geo.rsmKey}
                                        geography={geo}
                                        data-tooltip-id="map-tooltip"
                                        data-tooltip-content={`${stateName}: ${count} hits`}
                                        fill={count > 0 ? colorScale(count) : "#1e293b"}
                                        stroke="#0f172a"
                                        strokeWidth={0.5}
                                        style={{
                                            default: { outline: "none", transition: "all 0.3s" },
                                            hover: { fill: "#38bdf8", outline: "none", cursor: "pointer", stroke: "#fff", strokeWidth: 1 },
                                            pressed: { outline: "none" },
                                        }}
                                    />
                                );
                            })
                        }
                    </Geographies>
                </ZoomableGroup>
            </ComposableMap>

            <Tooltip
                id="map-tooltip"
                style={{
                    backgroundColor: "rgba(15, 23, 42, 0.9)",
                    color: "#fff",
                    borderRadius: "4px",
                    fontFamily: "monospace",
                    fontSize: "12px",
                    border: "1px solid rgba(255,255,255,0.1)"
                }}
            />

            {/* Legend Overlay */}
            <div className="absolute bottom-4 left-4 bg-slate-900/80 backdrop-blur-sm p-3 rounded-lg border border-white/5 pointer-events-none">
                <h4 className="text-xs font-bold text-white mb-2 font-mono uppercase">Activity Levels</h4>
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-sm bg-[#1e293b]"></span>
                        <span className="text-[10px] text-slate-400">No Activity</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-sm bg-[#334155]"></span>
                        <span className="text-[10px] text-slate-400">Low</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-sm bg-[#7c3aed]"></span>
                        <span className="text-[10px] text-slate-400">Medium</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-sm bg-[#dc2626]"></span>
                        <span className="text-[10px] text-slate-400">High</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-sm bg-[#b91c1c]"></span>
                        <span className="text-[10px] text-slate-400">Critical</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default NigeriaMap;
