"use strict";
/* TOPAZ - Bo loc frontend demo; thay PRODUCTS bang API trong job backend. */
(function () {
    const PRODUCTS = [
        {id:1,name:"Bleu de Chanel EDP",brand:"Chanel",gender:"nam",price:3950000,seasons:["Xuân","Hạ","Thu"],notes:["Bưởi","Gỗ đàn hương"],concentration:"EDP",origin:"Pháp",color:"#27455f",image:""},
        {id:2,name:"Sauvage EDP",brand:"Dior",gender:"nam",price:3750000,seasons:["Xuân","Hạ","Thu"],notes:["Cam bergamot","Tiêu"],concentration:"EDP",origin:"Pháp",color:"#212e42",image:""},
        {id:3,name:"Oud Wood EDP",brand:"Tom Ford",gender:"unisex",price:6950000,seasons:["Thu","Đông"],notes:["Trầm hương","Gỗ đàn hương"],concentration:"EDP",origin:"Mỹ",color:"#3a2922",image:""},
        {id:4,name:"Acqua di Giò Profondo",brand:"Giorgio Armani",gender:"nam",price:2950000,seasons:["Xuân","Hạ"],notes:["Hương biển","Cam bergamot"],concentration:"EDP",origin:"Ý",color:"#294b57",image:""},
        {id:5,name:"Y EDP",brand:"Yves Saint Laurent",gender:"nam",price:3450000,seasons:["Xuân","Thu"],notes:["Táo","Gỗ đàn hương"],concentration:"EDP",origin:"Pháp",color:"#182e48",image:""},
        {id:6,name:"Eros EDT",brand:"Versace",gender:"nam",price:2850000,seasons:["Xuân","Hạ"],notes:["Bạc hà","Táo"],concentration:"EDT",origin:"Ý",color:"#086b7f",image:""},
        {id:7,name:"La Vie Est Belle EDP",brand:"Lancôme",gender:"nu",price:3250000,seasons:["Thu","Đông"],notes:["Diên vĩ","Vani"],concentration:"EDP",origin:"Pháp",color:"#b77c95",image:""},
        {id:8,name:"J'adore Parfum d'Eau",brand:"Dior",gender:"nu",price:4200000,seasons:["Xuân","Hạ"],notes:["Hoa nhài","Hoa hồng"],concentration:"Parfum",origin:"Pháp",color:"#b79a67",image:""},
        {id:9,name:"Aventus",brand:"Creed",gender:"nam",price:7950000,seasons:["Xuân","Hạ","Thu"],notes:["Dứa","Bạch dương"],concentration:"EDP",origin:"Pháp",color:"#656961",image:""}
    ];

    const LABELS = {
        gender:"Giới tính",brand:"Thương hiệu",price:"Giá bán",
        seasons:"Mùa thích hợp",notes:"Note hương",
        concentration:"Nồng độ",origin:"Xuất xứ"
    };
    const PRICE_OPTIONS = [
        {value:"under-2",label:"Dưới 2 triệu",min:0,max:2000000},
        {value:"2-4",label:"2 – dưới 4 triệu",min:2000000,max:4000000},
        {value:"4-6",label:"4 – dưới 6 triệu",min:4000000,max:6000000},
        {value:"over-6",label:"Từ 6 triệu",min:6000000,max:Infinity}
    ];
    const OPTIONS = {
        gender:[
            {value:"nam",label:"Nam"},
            {value:"nu",label:"Nữ"},
            {value:"unisex",label:"Unisex"}
        ],
        brand:unique("brand"),
        price:PRICE_OPTIONS,
        seasons:["Xuân","Hạ","Thu","Đông"].map(toOption),
        notes:unique("notes"),
        concentration:unique("concentration"),
        origin:unique("origin")
    };
    const params = new URLSearchParams(location.search);
    const selected = Object.fromEntries(
        Object.keys(LABELS).map(key=>[key,new Set(params.getAll(key))])
    );
    if (!selected.gender.size && params.has("cat")) {
        selected.gender.add(params.get("cat"));
    }
    const state = {
        query:params.get("q")||"",
        sort:params.get("sort")||"default"
    };
    const grid=document.getElementById("products-grid");
    const filters=document.getElementById("catalog-filters");
    const sorter=document.getElementById("sort-order");
    if (!grid || !filters || !sorter) return;
    if (!["default","price-desc","price-asc"].includes(state.sort)) {
        state.sort="default";
    }
    sorter.value=state.sort;

    function toOption(value) { return {value,label:value}; }
    function unique(key) {
        return [...new Set(PRODUCTS.flatMap(product=>
            Array.isArray(product[key])?product[key]:[product[key]])
        )].sort((a,b)=>a.localeCompare(b,"vi")).map(toOption);
    }
    function clean(value) {
        return String(value).normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/đ/g, "d")
        .replace(/\bbleu\b/g, "blue")
        .trim();
    }
    function esc(value) {
        return String(value).replace(/[&<>"']/g,ch=>({
            "&":"&amp;","<":"&lt;",">":"&gt;",
            "\"":"&quot;","'":"&#39;"
        })[ch]);
    }

    function renderFilters() {
        filters.innerHTML=Object.entries(LABELS).map(([key,label])=>`
            <details class="catalog-filter" open>
                <summary>${label}</summary>
                <div class="catalog-filter-options">
                    ${OPTIONS[key].map(item=>`
                        <label class="catalog-option">
                            <input type="checkbox" data-filter="${key}"
                                value="${esc(item.value)}"
                                ${selected[key].has(item.value)?"checked":""}>
                            <span>${esc(item.label)}</span>
                        </label>
                    `).join("")}
                </div>
            </details>
        `).join("");
    }

    function inPrice(price) {
        return PRICE_OPTIONS.some(item=>
            selected.price.has(item.value) &&
            price>=item.min && price<item.max
        );
    }

    function matches(product) {
        if (state.query && !clean([
            product.name,product.brand,...product.notes
        ].join(" ")).includes(clean(state.query))) return false;

        return Object.keys(selected).every(key=>{
            const choices=selected[key];
            if (!choices.size) return true;
            if (key==="price") return inPrice(product.price);
            const values=Array.isArray(product[key])
                ?product[key]:[product[key]];
            return values.some(value=>choices.has(value));
        });
    }

    function card(product) {
        const photo=product.image
            ? `<img src="${esc(product.image)}" alt="${esc(product.name)}" loading="lazy">`
            : `<div class="catalog-bottle" style="--bottle-color:${esc(product.color)}">
                   <span>${esc(product.brand)}</span>
               </div>`;
        return `
            <article class="catalog-product">
                <div class="catalog-media">${photo}</div>
                <div class="catalog-product-body">
                    <p class="catalog-brand">${esc(product.brand)}</p>
                    <h2 class="catalog-name">${esc(product.name)}</h2>
                    <div class="catalog-bottom">
                        <p class="catalog-price">${product.price.toLocaleString("vi-VN")} ₫</p>
                        <button type="button"
                            class="catalog-cart-btn add-to-cart"
                            data-product="${esc(product.name)}"
                            aria-label="Thêm ${esc(product.name)} vào giỏ">🛒</button>
                    </div>
                </div>
            </article>
        `;
    }

    function updateTitle() {
        const genders=[...selected.gender];
        const names={
            nam:"Nước hoa nam",
            nu:"Nước hoa nữ",
            unisex:"Nước hoa unisex"
        };
        const title=genders.length===1
            ?names[genders[0]]||"Sản phẩm":"Sản phẩm";
        document.getElementById("catalog-title").textContent=title;
        document.title=title+" | TOPAZ Perfumes";
    }

    function renderChips() {
        const box=document.getElementById("active-filters");
        const chips=[];
        for (const key of Object.keys(selected)) {
            for (const value of selected[key]) {
                const label=OPTIONS[key].find(
                    x=>x.value===value
                )?.label||value;
                chips.push(`
                    <button class="catalog-chip" type="button"
                        data-remove="${key}" data-value="${esc(value)}">
                        ${esc(LABELS[key])}: ${esc(label)} ×
                    </button>
                `);
            }
        }
        if (state.query) {
            chips.push(`
                <button class="catalog-chip" type="button" data-remove="q">
                    Tìm: ${esc(state.query)} ×
                </button>
            `);
        }
        box.innerHTML=chips.join("");
        box.hidden=!chips.length;
    }

    function updateUrl() {
        const p=new URLSearchParams();
        if (state.query) p.set("q",state.query);
        if (selected.gender.size===1) {
            p.set("cat",[...selected.gender][0]);
        } else {
            selected.gender.forEach(value=>p.append("gender",value));
        }
        for (const key of Object.keys(selected)) {
            if (key==="gender") continue;
            selected[key].forEach(value=>p.append(key,value));
        }
        if (state.sort!=="default") p.set("sort",state.sort);
        history.replaceState(null,"",
            location.pathname+(p.size?"?"+p.toString():"")+location.hash);
    }

    function render() {
        const result=PRODUCTS.filter(matches);
        if (state.sort==="price-desc") {
            result.sort((a,b)=>b.price-a.price||a.id-b.id);
        }
        if (state.sort==="price-asc") {
            result.sort((a,b)=>a.price-b.price||a.id-b.id);
        }
        grid.innerHTML=result.map(card).join("");
        document.getElementById("products-count").textContent=
            `Hiển thị ${result.length} sản phẩm`;
        document.getElementById("catalog-empty").hidden=result.length>0;
        updateTitle();
        renderChips();
    }

    function resetFilters() {
        Object.values(selected).forEach(set=>set.clear());
        state.query="";
        state.sort="default";
        sorter.value="default";
        const input=document.getElementById("search-input");
        if (input) input.value="";
        renderFilters();
        updateUrl();
        render();
    }

    filters.addEventListener("change",event=>{
        const input=event.target.closest("input[data-filter]");
        if (!input) return;
        const set=selected[input.dataset.filter];
        if (input.checked) set.add(input.value);
        else set.delete(input.value);
        updateUrl();
        render();
    });

    document.getElementById("active-filters").addEventListener("click",event=>{
        const button=event.target.closest("button[data-remove]");
        if (!button) return;
        if (button.dataset.remove==="q") {
            state.query="";
            const input=document.getElementById("search-input");
            if (input) input.value="";
        } else {
            selected[button.dataset.remove].delete(button.dataset.value);
        }
        renderFilters();
        updateUrl();
        render();
    });

    sorter.addEventListener("change",()=>{
        state.sort=sorter.value;
        updateUrl();
        render();
    });
    document.getElementById("clear-filters").addEventListener("click",resetFilters);
    document.getElementById("empty-reset").addEventListener("click",resetFilters);

    const toggle=document.getElementById("toggle-filters");
    toggle.addEventListener("click",()=>{
        const open=document.getElementById("catalog-sidebar")
            .classList.toggle("is-open");
        toggle.setAttribute("aria-expanded",String(open));
    });

    document.addEventListener("topaz:search",event=>{
        event.preventDefault();
        state.query=event.detail.query.trim();
        updateUrl();
        render();
    });

    renderFilters();
    render();
})();
