/**
 * 校验公共体验库（src/data/experience-library.json）：
 * 数量、分类配额、id/name 唯一、summary 长度、关系目标、关系总数与类型分布、风险类提示。
 * 退出码：0 通过；1 失败（打印所有问题）。
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface Dims {
  cost: number;
  time: number;
  energy: number;
  social: number;
  risk: number;
  setting: string;
  ageRange: string;
}
interface Rel {
  type: string;
  target: string;
  weight?: number;
}
interface Node {
  id: string;
  name: string;
  summary: string;
  categoryPath: string[];
  tags: string[];
  dimensions: Dims;
  relations: Rel[];
}
interface Library {
  schemaVersion: number;
  nodes: Node[];
}

const QUOTA: Record<string, number> = {
  自然与户外: 20,
  运动与挑战: 18,
  旅行与远行: 16,
  美食与饮品: 14,
  艺术与创作: 18,
  音乐与表演: 14,
  阅读与书写: 14,
  游戏与影音: 14,
  社交与关系: 18,
  情感与家庭: 16,
  学习与职业: 18,
  生活仪式与内省: 16,
  冒险与风险: 14,
  手工与收藏: 12,
  城市与场所: 12,
  公益与跨文化: 12,
  人生里程碑: 14,
};

const ID_RE = /^exp\.[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)+$/;
const REL_TYPES = new Set(['similar', 'prerequisite', 'complement', 'conflict']);
const SETTINGS = new Set(['indoor', 'outdoor', 'both', 'virtual']);
const AGES = new Set(['all', 'teen', 'adult', 'senior', 'mixed']);
const RISK_WORDS = ['安全', '专业', '量力', '谨慎', '风险'];

function main(): number {
  const file = resolve(process.cwd(), 'src/data/experience-library.json');
  const errors: string[] = [];
  let lib: Library;
  try {
    lib = JSON.parse(readFileSync(file, 'utf8')) as Library;
  } catch (err) {
    console.error(`无法读取/解析 ${file}: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  }
  if (lib.schemaVersion !== 1) errors.push(`schemaVersion 应为 1，实际 ${String(lib.schemaVersion)}`);
  if (!Array.isArray(lib.nodes)) {
    console.error('nodes 不是数组');
    return 1;
  }
  const nodes = lib.nodes;
  console.log(`节点总数: ${nodes.length}`);

  if (nodes.length !== 260) errors.push(`节点总数应为 260，实际 ${nodes.length}`);

  const ids = new Set<string>();
  const names = new Set<string>();
  const idSet = new Set(nodes.map((n) => n.id));

  // 分类配额
  const catCount: Record<string, number> = {};
  for (const n of nodes) {
    const c = n.categoryPath?.[0] ?? '(无)';
    catCount[c] = (catCount[c] ?? 0) + 1;
  }
  for (const [cat, quota] of Object.entries(QUOTA)) {
    const actual = catCount[cat] ?? 0;
    if (actual !== quota) errors.push(`分类「${cat}」应有 ${quota} 个，实际 ${actual}`);
  }
  for (const cat of Object.keys(catCount)) {
    if (!(cat in QUOTA)) errors.push(`出现未登记的一级分类「${cat}」(${catCount[cat]} 个)`);
  }

  let relTotal = 0;
  let simComp = 0;
  const typeCount: Record<string, number> = {};

  for (const n of nodes) {
    if (!ID_RE.test(n.id)) errors.push(`id 格式不合法: ${n.id}`);
    if (ids.has(n.id)) errors.push(`id 重复: ${n.id}`);
    ids.add(n.id);
    if (names.has(n.name)) errors.push(`name 重复: ${n.name}`);
    names.add(n.name);
    if (typeof n.name !== 'string' || n.name.length === 0 || n.name.length > 40) {
      errors.push(`name 长度不合法(1-40): ${n.id} -> ${String(n.name).length}`);
    }
    if (typeof n.summary !== 'string' || n.summary.length === 0 || n.summary.length > 60) {
      errors.push(`summary 长度不合法(1-60): ${n.id} -> ${String(n.summary).length}`);
    }
    if (!Array.isArray(n.categoryPath) || n.categoryPath.length !== 2) {
      errors.push(`categoryPath 应为 2 层: ${n.id}`);
    }
    if (!Array.isArray(n.tags) || n.tags.length < 2 || n.tags.length > 5) {
      errors.push(`tags 应为 2-5 个: ${n.id} (${Array.isArray(n.tags) ? n.tags.length : '非数组'})`);
    }
    const d = n.dimensions;
    if (!d) {
      errors.push(`缺少 dimensions: ${n.id}`);
    } else {
      for (const k of ['cost', 'time', 'energy', 'social', 'risk'] as const) {
        const v = d[k];
        if (!Number.isInteger(v) || v < 0 || v > 5) errors.push(`dimensions.${k} 应为 0-5 整数: ${n.id}`);
      }
      if (!SETTINGS.has(d.setting)) errors.push(`setting 非法: ${n.id} (${d.setting})`);
      if (!AGES.has(d.ageRange)) errors.push(`ageRange 非法: ${n.id} (${d.ageRange})`);
    }
    if (!Array.isArray(n.relations)) {
      errors.push(`缺少 relations: ${n.id}`);
    } else {
      if (n.relations.length < 1) errors.push(`每个节点至少 1 条关系: ${n.id}`);
      const targets = new Set<string>();
      for (const r of n.relations) {
        relTotal += 1;
        if (!REL_TYPES.has(r.type)) errors.push(`关系类型非法: ${n.id} -> ${r.type}`);
        typeCount[r.type] = (typeCount[r.type] ?? 0) + 1;
        if (r.type === 'similar' || r.type === 'complement') simComp += 1;
        if (r.target === n.id) errors.push(`关系指向自己: ${n.id}`);
        if (!idSet.has(r.target)) errors.push(`关系目标不存在: ${n.id} -> ${r.target}`);
        if (targets.has(r.target)) errors.push(`同一节点重复 target: ${n.id} -> ${r.target}`);
        targets.add(r.target);
        if (r.weight !== undefined && (typeof r.weight !== 'number' || r.weight < 0 || r.weight > 1)) {
          errors.push(`weight 应在 0-1: ${n.id} -> ${r.target}`);
        }
      }
    }
    if (n.categoryPath?.[0] === '冒险与风险' || (d && d.risk >= 4)) {
      if (!RISK_WORDS.some((w) => n.summary.includes(w))) {
        errors.push(`风险类节点 summary 缺少安全提示: ${n.id} (${n.name})`);
      }
    }
  }

  console.log(`关系总数: ${relTotal}`, JSON.stringify(typeCount));
  if (relTotal < 300) errors.push(`关系总数应 ≥300，实际 ${relTotal}`);
  if (relTotal > 0 && simComp / relTotal < 0.5) {
    errors.push(`similar+complement 占比应 ≥50%，实际 ${((simComp / relTotal) * 100).toFixed(1)}%`);
  }

  if (errors.length > 0) {
    console.error(`\n校验失败，共 ${errors.length} 个问题：`);
    for (const e of errors.slice(0, 80)) console.error(` - ${e}`);
    if (errors.length > 80) console.error(` ... 还有 ${errors.length - 80} 条`);
    return 1;
  }
  console.log('\n体验库校验通过 ✅');
  return 0;
}

process.exit(main());
