
/* DesiMall Public Reviews v2.0
   Accurate rating summary and pagination.
   Published database reviews only.
*/

window.ReviewManager = {

  async fetchPage(productId, page = 1, limit = 10) {
    const id = String(productId || '');

    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      throw new Error('Invalid product ID');
    }

    const url =
      'https://desimall-backend.onrender.com/api/v1/reviews/public/product/' +
      encodeURIComponent(id) +
      '?page=' + page + '&limit=' + limit;

    const response = await fetch(url, {
      cache: 'no-store',
      credentials: 'omit'
    });

    if (!response.ok) {
      throw new Error('Reviews unavailable');
    }

    const data = await response.json();

    if (!data.success || !Array.isArray(data.reviews)) {
      throw new Error('Invalid review response');
    }

    data.reviews = data.reviews.filter(r =>
      Number.isInteger(Number(r.rating)) &&
      Number(r.rating) >= 1 &&
      Number(r.rating) <= 5
    );

    if (
      !Number.isFinite(Number(data.average_rating)) ||
      !Number.isSafeInteger(Number(data.total_reviews)) ||
      data.total_reviews < 0 ||
      !data.rating_distribution ||
      !data.pagination
    ) {
      throw new Error('Rating summary unavailable');
    }

    return data;
  },

  async fetch(productId) {
    const data = await this.fetchPage(productId, 1, 50);

    Object.defineProperty(data.reviews, 'ratingSummary', {
      value: {
        count: Number(data.total_reviews),
        average: Number(data.average_rating)
      },
      enumerable: false
    });

    return data.reviews;
  },

  summary(rows) {
    if (rows.ratingSummary) {
      return rows.ratingSummary;
    }

    return {
      count: rows.length,
      average: rows.length
        ? rows.reduce((s, r) => s + Number(r.rating), 0) / rows.length
        : 0
    };
  },

  async init(product) {

    const host = document.getElementById('dmPublicReviews');
    if (!host) return;

    const productId =
      product.ProductID || product.ID || product.id;

    const set = (id, value) => {
      const e = document.getElementById(id);
      if (e) e.textContent = value;
    };

    const add = (parent, tag, text = '') => {
      const e = document.createElement(tag);
      e.textContent = text;
      parent.appendChild(e);
      return e;
    };

    set('ratingVal', '—');
    set('reviewCount', '');

    host.textContent = 'Loading reviews…';

    try {

      let page = 1;
      const limit = 10;

      const data = await this.fetchPage(productId, page, limit);

      const count = Number(data.total_reviews);
      const average = Number(data.average_rating);

      set('ratingVal', count ? average.toFixed(1) : 'New');

      set(
        'reviewCount',
        count ? count + ' review' + (count === 1 ? '' : 's') : ''
      );

      host.replaceChildren();

      const heading = add(host, 'div');

      heading.style.cssText =
        'padding:16px 0;font-size:24px;font-weight:700;color:#ff9d32';

      heading.textContent = count
        ? average.toFixed(1) + ' / 5 ★'
        : 'No ratings yet';

      add(
        host,
        'p',
        count
          ? count + ' published review' + (count === 1 ? '' : 's')
          : 'No published reviews yet.'
      );

      if (!count) return;

      const distribution = data.rating_distribution;

      const keys = {
        5: 'five_star',
        4: 'four_star',
        3: 'three_star',
        2: 'two_star',
        1: 'one_star'
      };

      const breakdown = add(host, 'div');

      breakdown.style.cssText =
        'padding:12px 0 20px;max-width:450px';

      for (let star = 5; star >= 1; star--) {

        const quantity = Number(distribution[keys[star]]) || 0;
        const percent = Math.min(100, Math.max(0, quantity / count * 100));

        const row = add(breakdown, 'div');

        row.style.cssText =
          'display:flex;align-items:center;gap:10px;margin:8px 0';

        const label = add(row, 'span', star + ' ★');
        label.style.minWidth = '36px';

        const track = add(row, 'div');

        track.style.cssText =
          'flex:1;height:8px;background:#64748b33;border-radius:8px;overflow:hidden';

        const fill = add(track, 'div');

        fill.style.cssText =
          'height:100%;background:#ff9d32;border-radius:8px;width:' +
          percent + '%';

        const number = add(row, 'span', String(quantity));
        number.style.minWidth = '28px';
      }

      const list = add(host, 'div');

      const seen = new Set();

      const renderReviews = rows => {

        for (const r of rows) {

          if (seen.has(r.id)) continue;
          seen.add(r.id);

          const card = add(list, 'article');

          card.style.cssText =
            'border-top:1px solid #64748b55;padding:14px 0;overflow-wrap:anywhere';

          const rating = Number(r.rating);

          const stars = add(
            card,
            'strong',
            '★'.repeat(rating) + '☆'.repeat(5 - rating)
          );

          stars.style.color = '#ff9d32';

          add(card, 'p', r.review_text || '');

          if (r.created_at) {
            add(
              card,
              'small',
              new Date(r.created_at).toLocaleDateString('en-IN')
            );
          }

          if (r.seller_reply) {

            const reply = add(
              card,
              'p',
              'Seller reply: ' + r.seller_reply
            );

            reply.style.cssText =
              'padding:12px;background:#64748b18;border-radius:8px';
          }
        }
      };

      renderReviews(data.reviews);

      const status = add(host, 'p');

      status.style.cssText =
        'font-size:13px;opacity:0.8;margin-top:12px';

      const updateStatus = total => {
        status.textContent =
          'Showing ' + seen.size + ' of ' + total + ' reviews';
      };

      updateStatus(count);

      if (data.pagination.has_next) {

        const button = add(host, 'button', 'Load More Reviews');

        button.type = 'button';

        button.style.cssText =
          'padding:12px 20px;margin:12px 0;border:1px solid #ff9d32;' +
          'background:transparent;color:inherit;border-radius:8px;cursor:pointer';

        button.addEventListener('click', async () => {

          button.disabled = true;
          button.textContent = 'Loading…';

          try {

            const next = await this.fetchPage(
              productId,
              page + 1,
              limit
            );

            page++;

            renderReviews(next.reviews);

            updateStatus(Number(next.total_reviews));

            if (!next.pagination.has_next) {
              button.remove();
            } else {
              button.textContent = 'Load More Reviews';
              button.disabled = false;
            }

          } catch (e) {

            button.textContent = 'Retry Loading Reviews';
            button.disabled = false;

            console.warn('Review pagination:', e);
          }
        });
      }

    } catch (e) {

      host.textContent =
        'Reviews could not be loaded. Please refresh to try again.';

      console.warn('Public reviews:', e);
    }
  }
};
