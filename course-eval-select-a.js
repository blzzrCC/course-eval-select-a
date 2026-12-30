/* 评教全选「A. 认同」 v2
 * 改进点：
 *   1) 先打印执行上下文自检（URL / 元素数 / iframe 数），一眼看出是不是跑在正确的文档上；
 *   2) 递归遍历顶层文档 + 所有同源 iframe；
 *   3) 不依赖 role 属性，按真实文本匹配「A. 认同」，并向上找可点击祖先；
 *   4) 每次点击前 scrollIntoView，兼容虚拟滚动 / overflow 容器；
 *   5) 不触碰保存、提交、主观文本框。
 * 用法：评教页 F12 → 控制台（执行上下文选 top）→ 粘贴 → 回车。
 */
(async () => {
  const sleep = (ms = 80) => new Promise((r) => setTimeout(r, ms));

  // ---------- 自检 ----------
  const diag = () => {
    console.log(
      '%c[自检]',
      'color:#06c;font-weight:bold',
      'url =', location.href,
      '| title =', document.title,
      '| 元素总数 =', document.querySelectorAll('*').length,
      '| iframe 数 =', document.querySelectorAll('iframe,frame').length
    );
    if (document.querySelectorAll('*').length < 50) {
      console.warn('[自检] 元素过少：控制台执行上下文可能不是页面主文档，请把左上角下拉切到 top');
    }
  };
  diag();

  // ---------- 工具函数 ----------
  const A_RE = /^A\s*[.\u3002\uff0e\u3001]?\s*\u8ba4\u540c\s*$/; // A. 认同 / A认同 / A、认同

  const docs = () => {
    const out = [{ doc: document, tag: '[top]' }];
    const walk = (doc, prefix, depth) => {
      if (depth > 4) return;
      doc.querySelectorAll('iframe,frame').forEach((f, i) => {
        try {
          const d = f.contentDocument;
          if (d) {
            out.push({ doc: d, tag: `${prefix}/frame${i}` });
            walk(d, `${prefix}/frame${i}`, depth + 1);
          }
        } catch (e) {
          console.warn(prefix + `/frame${i} 跨域不可访问`);
        }
      });
    };
    walk(document, '[top]', 0);
    return out;
  };

  // 找到文本恰为「A. 认同」的最内层元素
  const findA = (doc) => {
    const all = Array.from(doc.querySelectorAll('div,span,li,label,td,p,a'));
    const hit = all.filter((el) => {
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      return t.length <= 10 && A_RE.test(t);
    });
    // 只保留最内层（去掉包含其他命中项的外层）
    return hit.filter((el) => !hit.some((o) => o !== el && el.contains(o)));
  };

  const clickable = (el) => {
    let cur = el;
    for (let i = 0; i < 4 && cur; i++) {
      const cls = String(cur.className || '');
      if (
        cur.getAttribute('role') === 'radio' ||
        /radio|option|choice|item/i.test(cls) ||
        cur.hasAttribute('tabindex')
      )
        return cur;
      cur = cur.parentElement;
    }
    return el;
  };

  const fire = (el) => {
    const r = el.getBoundingClientRect();
    const o = {
      bubbles: true,
      cancelable: true,
      view: el.ownerDocument.defaultView,
      clientX: r.left + r.width / 2,
      clientY: r.top + r.height / 2,
    };
    el.dispatchEvent(new PointerEvent('pointerdown', o));
    el.dispatchEvent(new MouseEvent('mousedown', o));
    el.dispatchEvent(new PointerEvent('pointerup', o));
    el.dispatchEvent(new MouseEvent('mouseup', o));
    el.dispatchEvent(new MouseEvent('click', o));
  };

  // ---------- 扫描并点击 ----------
  let clicks = 0;
  for (let pass = 1; pass <= 3; pass++) {
    for (const { doc, tag } of docs()) {
      const list = findA(doc);
      if (pass === 1) console.log(`[扫描] ${tag} 命中「A. 认同」${list.length} 个`);

      for (const el of list) {
        try {
          el.scrollIntoView({ block: 'center' });
          await sleep(30);
          const t = clickable(el);
          fire(el);
          if (t !== el) fire(t);
          clicks++;
        } catch (e) {}
      }
    }
    console.log(`[点击] 第 ${pass}/3 轮完成，累计 ${clicks} 次`);
    await sleep(200);
  }

  // ---------- 结果 ----------
  console.log('%c[完成]', 'color:#0a0;font-weight:bold', '总点击 =', clicks);
  console.log('[核对] 若页面上仍有未选中的 A 行，说明该表单分页/懒加载，把最后几行输出发我。');
})();
