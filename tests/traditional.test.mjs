/* Taiwan's characters only: the app's own text (code, page, styles, word data, manifests) has no Simplified-only
   character. A list of common ones, each with no use of its own in Taiwan (so 台, 里, 准, 划 and the like are left
   out). No browser. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { ROOT } from "../scripts/build.mjs";

const SIMPLIFIED = "们这个来时说对会学国东车线铁门开关问间见长马鸟书气电话语还进过边远运动机场区龙广厅饭馆医岛湾华丽记认识让请读写练习题词汇两样发头买卖钱钟级号码营业汤鸡鱼园图体将军总统师从众员单双历饮课谁觉亲爱应该经济组织网际标设计页数据库误错节结给红绿蓝黄灯县乡镇桥楼层启达转换务艺术剧纪兴荣兰莲庙坛滨滩渔阳阴难显视听选输赢复杂夺状态确购预约简签备声乐处条闭闸帮报实现尔为么吗妈骂无与专丢严亲儿产亿仅价优伤伦侧债储兑养兽决况冻净减凤击则刚创删别剑劝办劳势协卖卢卫压厌参变叙叹呜响哑团围圆圣坏块坚坟坠垄堕墙壮壳够夹奋奖妆妇娱娄婴宝实宠审宪宫宽宾寻导寿尘尝属岁岂岗岭峡币帅帐带帧废异弃张弹强归当录彻径忆忧怀恋恶恼悬惊惧惯愤戏战扑执扩扫扬扰抚抛抢护担拟拥拦择挂挡挤挥捞损据掷摄摆摇摊撑敌数断旧旷显晋晒晓晕暂杀权杨构枪枫柜栏树档梦检横欢欧歼毁毕汉沟没泪泽洁浅测浑浓涛涨渐湿满滥灭灵灾灿炉点烂烦烧热爷牵犹独狮献玛环画畅疗疯痒盖监盘矿砖础硕礼祷祸离种积称稳穷窃窍笔笼粮紧纠约纯纲纳纵纸纹纺细终绕绘络绝继续维缓编缘罗罚罢职联聪肃肠肤肿胀脑脏脚艰芦苏茧荐药莱萝萧虑虽虾蛮补衬袜装观规览订讨训议讯讲许论访证评诉译试诗诚询详说诸调谈谢谱贝负贡财责贤败货质贩贯贴贵费贺资赏赛赞赶趋跃践踪轨轮软轻载较辅辆辈辞辽迁违连迟适递逻遗邮邻郑酱释鉴针钢钥银铺链销锁锅键闪闯闲闷闹闻阁阅队阶陆陈险随隐雾韩顶项顺须顾顿领频颜额风飞饱饺饼驶驾验骑骗鲜鸭龟";

test("no Simplified-only character in the app's text", async () => {
  const dirs = { src: /\.ts$/, css: /\.css$/, data: /\.json$/, shared: /\.(ts|mjs|js|json)$/ };
  const files = ["index.html", "manifest.json", "manifest-next.json"];
  for (const [d, re] of Object.entries(dirs)) {
    for (const f of await readdir(join(ROOT, d), { recursive: true }).catch(() => [])) {
      if (re.test(f)) {
        files.push(join(d, f));
      }
    }
  }
  const bad = [];
  for (const f of files) {
    const text = await readFile(join(ROOT, f), "utf8").catch(() => "");
    text.split("\n").forEach((line, i) => {
      for (const ch of line) {
        if (SIMPLIFIED.includes(ch)) {
          bad.push(`${f}:${i + 1} ${ch}`);
        }
      }
    });
  }
  assert.ok(files.length > 30, "it read the app's files (" + files.length + ")");
  assert.deepEqual(bad, [], "Simplified characters: " + bad.slice(0, 20).join(", "));
});
