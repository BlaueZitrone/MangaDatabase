import type { Rating } from '../types/manga';
import { useTranslation } from 'react-i18next';
import './RadarChart.css';

interface RadarChartProps {
    rating: Rating;
}

export function RadarChart({ rating }: RadarChartProps) {
    const { t } = useTranslation();

    // Hexagon requires 6 data points
    const points = [
        { label: t('form.art_style', 'Art Style'), value: rating.art_style || 0 },
        { label: t('form.story', 'Story'), value: rating.story || 0 },
        { label: t('form.characters', 'Characters'), value: rating.characters || 0 },
        { label: t('form.world_building', 'World'), value: rating.world_building || 0 },
        { label: t('form.emotional_impact', 'Emotion'), value: rating.emotional_impact || 0 },
        { label: t('form.overall_enjoyment', 'Enjoyment'), value: rating.overall_enjoyment || 0 }
    ];

    const size = 300;
    const center = size / 2;
    const radius = (size / 2) - 40; // Leave space for labels
    const maxScore = 10;

    // Calculate coordinates for a polygon based on values
    const getCoordinatesForValue = (value: number, index: number, totalPoints: number) => {
        // Start from top (index 0) and go clockwise
        const angle = (Math.PI * 2 * index) / totalPoints - Math.PI / 2;
        const distance = (value / maxScore) * radius;
        return {
            x: center + Math.cos(angle) * distance,
            y: center + Math.sin(angle) * distance
        };
    };

    // Generate SVG polygon points string
    const polygonPoints = points.map((p, i) => {
        const coords = getCoordinatesForValue(p.value, i, points.length);
        return `${coords.x},${coords.y}`;
    }).join(' ');

    // Generate background grid hexagons
    const gridLevels = 5;
    const gridPolygons = Array.from({ length: gridLevels }).map((_, levelIndex) => {
        const levelValue = ((levelIndex + 1) / gridLevels) * maxScore;
        return points.map((_, i) => {
            const coords = getCoordinatesForValue(levelValue, i, points.length);
            return `${coords.x},${coords.y}`;
        }).join(' ');
    });

    return (
        <div className="radar-chart-container">
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                {/* Background Grid */}
                <g className="radar-grid">
                    {gridPolygons.map((pts, i) => (
                        <polygon key={i} points={pts} className="grid-polygon" />
                    ))}
                    {/* Axis lines */}
                    {points.map((_, i) => {
                        const coords = getCoordinatesForValue(maxScore, i, points.length);
                        return (
                            <line
                                key={i}
                                x1={center} y1={center}
                                x2={coords.x} y2={coords.y}
                                className="grid-axis"
                            />
                        );
                    })}
                </g>

                {/* Data Polygon */}
                <polygon
                    points={polygonPoints}
                    className="data-polygon animate-grow"
                />

                {/* Data Points */}
                {points.map((p, i) => {
                    const coords = getCoordinatesForValue(p.value, i, points.length);
                    return (
                        <circle
                            key={i}
                            cx={coords.x}
                            cy={coords.y}
                            r={4}
                            className="data-point"
                        />
                    );
                })}

                {/* Labels */}
                {points.map((p, i) => {
                    // Push labels slightly outside the max radius
                    const labelDist = radius + 20;
                    const angle = (Math.PI * 2 * i) / points.length - Math.PI / 2;
                    const x = center + Math.cos(angle) * labelDist;
                    const y = center + Math.sin(angle) * labelDist;

                    let textAnchor: 'middle' | 'start' | 'end' = 'middle';
                    if (x > center + 10) textAnchor = 'start';
                    if (x < center - 10) textAnchor = 'end';

                    return (
                        <text
                            key={i}
                            x={x}
                            y={y + 4} /* slight vertical adjustment */
                            textAnchor={textAnchor}
                            className="chart-label"
                        >
                            {p.label} {p.value}
                        </text>
                    );
                })}
            </svg>
        </div>
    );
}
