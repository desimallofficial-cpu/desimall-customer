/* DesiMall published reviews — no local or demo reviews. */
window.ReviewManager = {
  async fetch(productId) {
    const id=String(productId||'');
    if(!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Invalid product ID');
    const response=await fetch('https://desimall-backend.onrender.com/api/v1/reviews/public/product/'+encodeURIComponent(id),{cache:'no-store',credentials:'omit'});
    if(!response.ok) throw new Error('Reviews unavailable');
    const data=await response.json();
    if(!data.success||!Array.isArray(data.reviews)) throw new Error('Invalid review response');
    return data.reviews.filter(r=>Number.isInteger(Number(r.rating))&&Number(r.rating)>=1&&Number(r.rating)<=5);
  },
  summary(rows){return {count:rows.length,average:rows.length?rows.reduce((s,r)=>s+Number(r.rating),0)/rows.length:0};},
  async init(product){
    const host=document.getElementById('dmPublicReviews'); if(!host)return;
    const set=(id,value)=>{const e=document.getElementById(id);if(e)e.textContent=value;};
    set('ratingVal','—');set('reviewCount','');host.textContent='Loading reviews…';
    try{
      const rows=await this.fetch(product.ProductID||product.ID||product.id), s=this.summary(rows);
      set('ratingVal',s.count?s.average.toFixed(1):'New');set('reviewCount',s.count?(s.count===50?'Latest 50 reviews':s.count+' review'+(s.count===1?'':'s')):'');
      host.replaceChildren();
      const add=(parent,tag,text)=>{const e=document.createElement(tag);e.textContent=text;parent.appendChild(e);return e;};
      add(host,'p',s.count?`${s.average.toFixed(1)} / 5 · ${s.count===50?'Latest 50 reviews':s.count+' published review'+(s.count===1?'':'s')}`:'No published reviews yet.');
      for(const r of rows){const card=add(host,'article','');card.style.cssText='border-top:1px solid #64748b55;padding:14px 0;overflow-wrap:anywhere';const stars=add(card,'strong','★'.repeat(Number(r.rating))+'☆'.repeat(5-Number(r.rating)));stars.style.color='#ff9d32';add(card,'p',r.review_text||'');if(r.created_at)add(card,'small',new Date(r.created_at).toLocaleDateString('en-IN'));if(r.seller_reply)add(card,'p','Seller reply: '+r.seller_reply);}
    }catch(e){host.textContent='Reviews could not be loaded. Please refresh to try again.';console.warn('Public reviews:',e);}
  }
};
