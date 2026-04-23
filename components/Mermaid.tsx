import React, { useEffect, useRef } from 'react';
import mermaid from 'mermaid';

mermaid.initialize({
  startOnLoad: true,
  theme: 'dark',
  securityLevel: 'loose',
  fontFamily: 'Inter, sans-serif',
});

interface MermaidProps {
  chart: string;
}

const Mermaid: React.FC<MermaidProps> = ({ chart }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const renderChart = async () => {
      if (ref.current && chart) {
        try {
          // Clean the chart string if it contains markdown code block markers
          let cleanChart = chart.trim();
          if (cleanChart.startsWith('```mermaid')) {
            cleanChart = cleanChart.replace(/^```mermaid\n?/, '').replace(/\n?```$/, '');
          } else if (cleanChart.startsWith('```')) {
            cleanChart = cleanChart.replace(/^```\n?/, '').replace(/\n?```$/, '');
          }

          const id = 'mermaid-' + Math.random().toString(36).substring(2, 11);
          const { svg } = await mermaid.render(id, cleanChart);
          if (ref.current) {
            ref.current.innerHTML = svg;
          }
        } catch (error) {
          console.error('Mermaid rendering failed:', error);
          if (ref.current) {
            ref.current.innerHTML = '<p className="text-red-500 text-xs">Failed to render diagram. Please check the syntax.</p>';
          }
        }
      }
    };

    renderChart();
  }, [chart]);

  return (
    <div 
      ref={ref} 
      className="mermaid-container bg-gray-950/50 rounded-xl p-4 border border-gray-800 overflow-x-auto flex justify-center"
    />
  );
};

export default Mermaid;
