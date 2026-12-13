import { type ReactNode } from "react";
import charterEn from "@/data/charter.en.md?raw";
import charterZh from "@/data/charter.zh.md?raw";
import { Button } from "@/components/ui/button";
import { ExternalLink, BookOpen } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { charterUrlEn, charterUrlZh } from "@/data/regulations";
import "./css/styles.css";

function inlineMarkdown(value: string, keyPrefix: string): ReactNode[] {
  const normalized = value.replace(/\\([\\`*_{}[\]()#+.!-])/g, "$1");
  const pattern = /`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*]+)\*/g;
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(normalized)) !== null) {
    if (match.index > lastIndex) nodes.push(normalized.slice(lastIndex, match.index));
    const key = `${keyPrefix}-${match.index}`;
    if (match[1] !== undefined) nodes.push(<code key={key}>{match[1]}</code>);
    else if (match[2] !== undefined) nodes.push(<strong key={key}>{match[2]}</strong>);
    else if (match[3] !== undefined) nodes.push(<strong key={key}>{match[3]}</strong>);
    else if (match[4] !== undefined) nodes.push(<em key={key}>{match[4]}</em>);
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < normalized.length) nodes.push(normalized.slice(lastIndex));
  return nodes;
}

function tableCells(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  return /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(line.trim());
}

function isStandaloneIdentifier(line: string): boolean {
  return /^`[^`]+`(?:\s+`[^`]+`)*$/.test(line.trim());
}

function markdownToReact(source: string): ReactNode[] {
  const rawLines = source.replace(/\r/g, "").split("\n");
  const lines: string[] = [];
  let inFrontMatter = false;
  let frontMatterStarted = false;

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (!frontMatterStarted && trimmed === "---") {
      frontMatterStarted = true;
      inFrontMatter = true;
      continue;
    }
    if (inFrontMatter) {
      if (trimmed === "---") inFrontMatter = false;
      continue;
    }
    if (isStandaloneIdentifier(line)) continue;
    lines.push(line);
  }

  const blocks: ReactNode[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();
    if (!trimmed) {
      index += 1;
      continue;
    }

    const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const level = Math.min(heading[1].length + 1, 6);
      const content = inlineMarkdown(heading[2], `heading-${index}`);
      const key = `heading-${index}`;
      if (level === 2) blocks.push(<h2 key={key}>{content}</h2>);
      else if (level === 3) blocks.push(<h3 key={key}>{content}</h3>);
      else if (level === 4) blocks.push(<h4 key={key}>{content}</h4>);
      else if (level === 5) blocks.push(<h5 key={key}>{content}</h5>);
      else blocks.push(<h6 key={key}>{content}</h6>);
      index += 1;
      continue;
    }

    if (line.includes("|") && index + 1 < lines.length && isTableSeparator(lines[index + 1])) {
      const start = index;
      const header = tableCells(line);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].trim().includes("|")) {
        rows.push(tableCells(lines[index]));
        index += 1;
      }
      blocks.push(
        <div className="overflow-x-auto" key={`table-${start}`}>
          <table>
            <thead>
              <tr>{header.map((cell, cellIndex) => <th key={`header-${cellIndex}`}>{inlineMarkdown(cell, `table-${start}-header-${cellIndex}`)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={`row-${rowIndex}`}>
                  {row.map((cell, cellIndex) => <td key={`cell-${cellIndex}`}>{inlineMarkdown(cell, `table-${start}-${rowIndex}-${cellIndex}`)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (/^>/.test(trimmed)) {
      const start = index;
      const quoteLines: string[] = [];
      while (index < lines.length && /^>/.test(lines[index].trim())) {
        const quoteLine = lines[index].trim().replace(/^>\s?/, "");
        quoteLines.push(quoteLine.replace(/^#{1,6}\s+/, ""));
        index += 1;
      }
      const content = quoteLines.flatMap((quoteLine, quoteIndex) => [
        ...(quoteIndex ? [<br key={`quote-break-${quoteIndex}`} />] : []),
        ...inlineMarkdown(quoteLine, `quote-${start}-${quoteIndex}`),
      ]);
      blocks.push(<blockquote key={`quote-${start}`}>{content}</blockquote>);
      continue;
    }

    const start = index;
    const paragraphLines: string[] = [];
    while (index < lines.length) {
      const current = lines[index];
      const currentTrimmed = current.trim();
      if (!currentTrimmed || /^(#{1,6})\s+/.test(currentTrimmed) || /^>/.test(currentTrimmed)) break;
      if (current.includes("|") && index + 1 < lines.length && isTableSeparator(lines[index + 1])) break;
      paragraphLines.push(currentTrimmed);
      index += 1;
    }
    const content = paragraphLines.flatMap((paragraphLine, paragraphIndex) => [
      ...(paragraphIndex ? [<br key={`paragraph-break-${paragraphIndex}`} />] : []),
      ...inlineMarkdown(paragraphLine, `paragraph-${start}-${paragraphIndex}`),
    ]);
    blocks.push(<p key={`paragraph-${start}`}>{content}</p>);
  }

  return blocks;
}

export default function Charter() {
  const { isEnglish } = useLanguage();
  const document = isEnglish ? charterEn : charterZh;
  const sourceUrl = isEnglish ? charterUrlEn : charterUrlZh;

  return (
    <div className="min-h-screen bg-muted/10 py-12">
      <div className="container mx-auto px-4 max-w-5xl">
        <div className="mb-12 text-center">
          <h1 className="H1">
            {isEnglish ? "Charter of the Federation of United Micronations Organisation" : "聯合微國家組織憲章"}
          </h1>
          <p className="P-subtitle">
            {isEnglish
              ? "The complete Version VII Charter, including the articles, amendment history and supplementary provisions adopted at the 37th Regular Conference."
              : "第七版《聯合微國家組織憲章》完整內容，包含正式條文、憲章修改歷史及第三十七次組織例會通過的附章。"}
          </p>
          <Button asChild className="bg-primary hover:bg-primary/90">
            <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              {isEnglish ? "Open the original HackMD document" : "在 HackMD 閱讀原始憲章"}
              <ExternalLink className="w-4 h-4 ml-1" />
            </a>
          </Button>
        </div>

        <article className="Article-base">{markdownToReact(document)}</article>
      </div>
    </div>
  );
}
