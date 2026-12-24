import React from 'react';

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#E6FFF4]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function MarkdownText({ content }: { content: string }) {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keySuffix: number) => {
    if (listItems.length > 0) {
      blocks.push(
        <ul key={`ul-${keySuffix}`} className="list-disc pl-5 space-y-1 text-sm text-[#C1FAE6]">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineBold(item)}
            </li>
          ))}
        </ul>
      );
      listItems = [];
    }
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      listItems.push(line.slice(2));
      return;
    }
    flushList(idx);
    if (line.startsWith('### ')) {
      blocks.push(
        <h4 key={idx} className="text-sm font-semibold text-[#00E29F] pt-2">
          {renderInlineBold(line.slice(4))}
        </h4>
      );
    } else if (line.startsWith('## ')) {
      blocks.push(
        <h3 key={idx} className="text-base font-semibold text-[#E6FFF4] pt-2">
          {renderInlineBold(line.slice(3))}
        </h3>
      );
    } else {
      blocks.push(
        <p key={idx} className="text-sm text-[#C1FAE6] leading-relaxed">
          {renderInlineBold(line)}
        </p>
      );
    }
  });

  flushList(lines.length);
  return <div className="space-y-2">{blocks}</div>;
}
