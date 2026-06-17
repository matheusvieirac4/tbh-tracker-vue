<template>
  <div class="tab-panel active">

    <!-- Not logged in -->
    <div v-if="!auth.isLoading && !auth.currentUser">
      <AuthForm />
    </div>

    <template v-else-if="auth.currentUser">

    <!-- Profile header (from save or cloud) -->
    <div v-if="live.profile" class="prof-header">
      <div class="prof-id">
        <div class="prof-avatar">
          <img v-if="avatarSrc" :src="avatarSrc" referrerpolicy="no-referrer" class="prof-avatar-img" @error="e => e.target.style.display='none'" />
          <i v-else class="ph ph-user"></i>
        </div>
        <div class="prof-id-text">
          <div class="prof-name">{{ profName }}</div>
          <div class="prof-meta">{{ profMeta }}</div>
        </div>
      </div>
      <div class="prof-gear">
        <div class="prof-gear-label">Valor do gear</div>
        <div class="prof-gear-val">
          {{ live.gearCents != null
            ? (live.gearCents > 0 ? 'R$ ' + fmtBrl(live.gearCents) : '—')
            : 'calculando…' }}
        </div>
        <div class="prof-gear-sub">
          {{ live.gearCount != null ? `${live.gearPriced}/${live.gearCount} precificados` : '' }}
        </div>
      </div>
    </div>

    <!-- Power stats grid -->
    <div v-if="live.profile?.stats" class="prof-power">
      <div class="prof-kicker">Power</div>
      <div class="prof-power-grid">
        <div class="prof-stat"><div class="prof-stat-label"><i class="ph ph-mountains"></i> Maior estágio</div><div class="prof-stat-val">{{ profDecodeStage(live.profile.stats.maxStageKey) }}</div></div>
        <div class="prof-stat"><div class="prof-stat-label"><i class="ph ph-target"></i> Dano total</div><div class="prof-stat-val">{{ live.liveFmtBig(live.profile.stats.totalDamage) }}</div></div>
        <div class="prof-stat"><div class="prof-stat-label"><i class="ph ph-star"></i> XP total</div><div class="prof-stat-val">{{ live.liveFmtBig(live.profile.stats.xpGained) }}</div></div>
        <div class="prof-stat"><div class="prof-stat-label"><i class="ph ph-coins"></i> Ouro atual</div><div class="prof-stat-val">{{ live.liveFmtBig(live.profile.stats.gold) }}</div></div>
        <div class="prof-stat exp"><div class="prof-stat-label"><i class="ph ph-skull"></i> Mobs mortos</div><div class="prof-stat-val">{{ live.liveFmtBig(live.profile.stats.mobsKilled) }}</div></div>
        <div class="prof-stat exp"><div class="prof-stat-label"><i class="ph ph-flag-checkered"></i> Runs / clears</div><div class="prof-stat-val">{{ live.liveFmtBig(live.profile.stats.runs) }}</div></div>
        <div class="prof-exp-note" style="grid-column:1/-1">* valor experimental — agregado ainda não 100% confirmado contra a tela do jogo.</div>
      </div>
    </div>

    <!-- Party -->
    <div v-if="live.profile?.party?.length" class="prof-classes">
      <div class="prof-kicker">Party</div>
      <div class="prof-class-row">
        <div v-for="p in live.profile.party" :key="p.key" class="prof-class">
          <div class="prof-class-top">
            <div class="prof-class-badge">
              <img v-if="PROF_CLASS_GIF[p.cls]" :src="`/assets/${PROF_CLASS_GIF[p.cls]}`" :alt="p.cls" />
              <i v-else class="ph ph-shield-check"></i>
            </div>
            <div>
              <div class="prof-class-name">{{ p.name }}</div>
              <div class="prof-class-lv">{{ p.cls }} · Nível {{ p.level }}</div>
            </div>
          </div>
          <div class="prof-class-skills">
            <span v-if="p.skills?.length" v-for="sk in p.skills" :key="sk" class="prof-skill-chip">{{ sk }}</span>
            <span v-else class="prof-class-lv">sem skills equipadas</span>
          </div>
        </div>
      </div>
      <div class="prof-actions">
        <template v-if="live.connected && live.profile">
          <button class="live-btn ghost sm" @click="openInvModal">
            <i class="ph ph-vault"></i> Ver baús
            <span class="live-bag-count">({{ live.stash.length }})</span>
          </button>
          <button class="live-btn ghost sm" @click="openRuneModal">
            <i class="ph ph-sword"></i> Ver runas
          </button>
        </template>
        <span v-else class="prof-actions-hint"><i class="ph ph-info"></i> Conecte seu save local para acessar o inventário e runas</span>
      </div>
    </div>

    <!-- ── Modal Inventário ── -->
    <Teleport to="body">
      <div v-if="showInvModal" class="sv-modal-overlay" @click.self="showInvModal = false">
        <div class="sv-modal">
          <div class="sv-modal-header">
            <div class="sv-modal-title"><i class="ph ph-vault"></i> Baús</div>
            <button class="sv-modal-close" @click="showInvModal = false"><i class="ph ph-x"></i></button>
          </div>

          <!-- Summary -->
          <div class="sv-inv-summary" v-if="invMostValuable">
            <div class="sv-inv-sum-item">
              <span class="sv-inv-sum-label">Item mais valioso</span>
              <span class="sv-inv-sum-val">{{ invMostValuable.pt || invMostValuable.n }}</span>
            </div>
            <div class="sv-inv-sum-item">
              <span class="sv-inv-sum-label">Total</span>
              <span class="sv-inv-sum-val">{{ live.stash.length }} itens</span>
            </div>
          </div>

          <!-- Filters -->
          <div class="sv-inv-filters">
            <input v-model="invSearch" class="sv-inv-search" placeholder="Buscar item..." />
            <select v-model="invGrade" class="sv-inv-grade-sel">
              <option value="">Todas raridades</option>
              <option v-for="g in GRADES" :key="g.k" :value="g.k">{{ g.pt }}</option>
            </select>
          </div>

          <!-- Grid -->
          <div class="sv-inv-grid">
            <div v-if="!filteredBag.length" class="sv-inv-empty">Nenhum item encontrado.</div>
            <div v-for="item in filteredBag" :key="item.k + item.n" class="sv-inv-card">
              <div class="sv-inv-card-icon-wrap">
                <img v-if="item.ic" :src="`/icons/${item.ic}`" class="sv-inv-card-icon" onerror="this.style.opacity='.2'" />
                <i v-else class="ph ph-sword sv-inv-card-icon-fb"></i>
              </div>
              <div class="sv-inv-card-info">
                <div class="sv-inv-card-name" :title="item.n">{{ item.pt || item.n }}</div>
                <span v-if="item.g" class="sv-grade-badge" :class="`sv-badge-${item.g}`">{{ SV_GRADE_PT[item.g] || item.g }}</span>
              </div>
              <div v-if="item.tr" class="sv-inv-card-price-row">
                <span v-if="live.itemPrices[String(item.k)] === undefined" class="sv-inv-card-price loading">—</span>
                <span v-else-if="live.itemPrices[String(item.k)]" class="sv-inv-card-price">{{ live.itemPrices[String(item.k)]?.brl }}</span>
                <span v-else class="sv-inv-card-price dim">—</span>
                <a v-if="item.n"
                  :href="`https://steamcommunity.com/market/listings/3678970/${encodeURIComponent(item.n)}`"
                  target="_blank" rel="noopener" class="sv-market-btn" title="Ver no Steam Market">
                  <svg class="sv-steam-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.186.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.606 0 11.979 0zM7.54 18.21l-1.473-.61a2.507 2.507 0 001.418 1.418l.055-.808zm3.842-2.223a2.508 2.508 0 00-2.854-2.487l1.532.635a1.863 1.863 0 01-.014 3.429l-1.473.61a2.508 2.508 0 002.809-2.187zm5.817-10.49a3.016 3.016 0 00-3.013 3.016 3.016 3.016 0 003.013 3.015 3.016 3.016 0 003.016-3.015 3.017 3.017 0 00-3.016-3.016zm.001 5.545a2.532 2.532 0 01-2.531-2.529 2.532 2.532 0 012.531-2.53 2.533 2.533 0 012.532 2.53 2.532 2.532 0 01-2.532 2.529z"/></svg>
                  Market
                </a>
              </div>
              <a v-else-if="item.n"
                :href="`https://steamcommunity.com/market/listings/3678970/${encodeURIComponent(item.n)}`"
                target="_blank" rel="noopener" class="sv-market-btn" title="Ver no Steam Market">
                <svg class="sv-steam-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.186.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.606 0 11.979 0zM7.54 18.21l-1.473-.61a2.507 2.507 0 001.418 1.418l.055-.808zm3.842-2.223a2.508 2.508 0 00-2.854-2.487l1.532.635a1.863 1.863 0 01-.014 3.429l-1.473.61a2.508 2.508 0 002.809-2.187zm5.817-10.49a3.016 3.016 0 00-3.013 3.016 3.016 3.016 0 003.013 3.015 3.016 3.016 0 003.016-3.015 3.017 3.017 0 00-3.016-3.016zm.001 5.545a2.532 2.532 0 01-2.531-2.529 2.532 2.532 0 012.531-2.53 2.533 2.533 0 012.532 2.53 2.532 2.532 0 01-2.532 2.529z"/></svg>
                Market
              </a>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ── Modal Runas ── -->
    <Teleport to="body">
      <div v-if="showRuneModal" class="sv-modal-overlay" @click.self="showRuneModal = false">
        <div class="sv-modal">
          <div class="sv-modal-header">
            <div class="sv-modal-title"><i class="ph ph-diamond"></i> Runas</div>
            <button class="sv-modal-close" @click="showRuneModal = false"><i class="ph ph-x"></i></button>
          </div>

          <div class="sv-rune-modal-body">
            <!-- Summary -->
            <div class="sv-rune-summary">
              <div class="sv-rune-stat"><b>{{ runeSummary.points }}</b>pontos investidos</div>
              <div class="sv-rune-stat gold"><b>{{ runeSummary.maxed }}</b>runas máximas</div>
              <div class="sv-rune-stat teal"><b>{{ runeSummary.progress }}</b>em progresso</div>
              <div class="sv-rune-stat dim"><b>{{ runeSummary.locked }}</b>não investidas</div>
            </div>

            <!-- Filters -->
            <div class="sv-rune-filters">
              <button v-for="f in RUNE_FILTERS" :key="f.k"
                class="sv-rune-filter-btn" :class="{ active: runeFilter === f.k }"
                @click="runeFilter = f.k">{{ f.label }}</button>
            </div>

            <!-- Grid -->
            <div class="sv-rune-grid">
              <div v-if="!filteredRunes.length" class="sv-rune-empty">Nenhuma runa encontrada.</div>
              <div v-for="rune in filteredRunes" :key="rune.k" class="sv-rune-card"
                :class="{ maxed: rune.lv >= rune.max && rune.max > 0, 'in-progress': rune.lv > 0 && rune.lv < rune.max, locked: rune.lv === 0 }">
                <img v-if="rune.ic" :src="`/rune_icons/${rune.ic}.png`" class="sv-rune-icon" onerror="this.style.opacity='.2'" />
                <i v-else class="ph ph-diamond sv-rune-icon-fb"></i>
                <div class="sv-rune-info">
                  <div class="sv-rune-name" :title="rune.n">{{ rune.n }}</div>
                  <div class="sv-rune-progress">
                    <div class="sv-rune-bar-wrap">
                      <div class="sv-rune-bar" :style="{ width: (rune.max > 0 ? (rune.lv / rune.max) * 100 : 0) + '%' }"></div>
                    </div>
                    <span class="sv-rune-lv">{{ rune.lv }}/{{ rune.max }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Unsupported notice (mobile / Firefox / Safari) -->
    <div v-if="!live.fssSupported" class="live-unsupported">
      <i class="ph ph-info"></i>
      <div>
        <b>Este aparelho é só pra visualizar.</b>
        A conexão do save ao vivo só funciona no <b>Chrome ou Edge do computador</b> (onde o jogo roda). Aqui você só precisa <b>entrar com sua conta</b> acima para <b>ver ao vivo</b> o que o seu PC está publicando — não é preciso enviar nenhum arquivo.
      </div>
    </div>

    <!-- Connect bar -->
    <div class="live-connect-bar">
      <button v-if="live.fssSupported" class="live-btn primary" :class="{ stale: isStale }" @click="live.connect()">
        <i :class="isStale ? 'ph ph-arrow-clockwise' : 'ph ph-link'"></i>
        {{ !live.connected ? 'Conectar save ao vivo' : isStale ? 'Reconectar save' : 'Conectado' }}
      </button>
      <div class="live-status" :class="{ 'live-status-stale': isStale }">
        <span class="live-dot" :class="isStale ? 'wait' : live.statusKind"></span>
        {{ isStale ? 'Atenção: conectado, mas faz um tempo desde a última atualização.' : live.statusText }}
      </div>
      <button v-if="live.connected" class="live-btn ghost live-btn-disconnect" @click="live.disconnect()">
        <i class="ph ph-plugs-connected"></i> Desconectar
      </button>
    </div>

    <!-- Live dashboard -->
    <div v-if="live.connected" class="live-dash">
      <div class="live-cards">
        <div class="live-card xp">
          <div class="live-card-label"><i class="ph ph-star"></i> XP / hora</div>
          <div class="live-card-val">{{ live.xpH != null ? live.liveFmtBig(live.xpH) : '—' }}</div>
          <div class="live-card-sub">{{ live.xpTs ? 'última: ' + new Date(live.xpTs).toLocaleTimeString('pt-BR') : 'aguardando mudança…' }}</div>
        </div>
        <div class="live-card gold">
          <div class="live-card-label"><i class="ph ph-coins"></i> Ouro / hora</div>
          <div class="live-card-val">{{ live.goldH != null ? live.liveFmtBig(live.goldH) : '—' }}</div>
          <div class="live-card-sub">{{ live.goldTs ? 'última: ' + new Date(live.goldTs).toLocaleTimeString('pt-BR') : 'aguardando mudança…' }}</div>
        </div>
      </div>

      <div class="live-session">
        <div class="live-kicker">Sessão atual</div>
        <div class="live-session-grid">
          <div><span>Sessão iniciada</span><b>{{ sessionStartDisplay }}</b></div>
          <div><span>Tempo</span><b>{{ sessionDurDisplay }}</b></div>
          <div><span>XP ganho</span><b>{{ live.liveFmtBig(live.session.xp) }}</b></div>
          <div><span>Ouro ganho</span><b>{{ live.liveFmtBig(live.session.gold) }}</b></div>
          <div><span>Atualizações</span><b>{{ live.session.ticks }}</b></div>
        </div>
        <button class="live-btn ghost sm" @click="live.resetSession()">
          <i class="ph ph-arrow-counter-clockwise"></i> Zerar sessão
        </button>
      </div>

      <div class="live-extra">
        <div class="live-inv">
          <div class="live-kicker"><i class="ph ph-steam-logo"></i> Valor do inventário</div>
          <div class="live-inv-val">
            {{ live.invCents != null ? (live.invCents > 0 ? 'R$ ' + fmtBrl(live.invCents) : '—') : 'calculando…' }}
          </div>
          <div class="live-inv-sub">{{ live.invCount != null ? `${live.invPriced}/${live.invCount} itens precificados` : '' }}</div>
        </div>
        <div class="live-map">
          <div class="live-kicker"><i class="ph ph-map-pin"></i> Estágio atual</div>
          <div class="live-map-val">{{ live.stage }}</div>
          <div class="live-inv-sub">{{ live.goldNow ? 'Ouro total: ' + live.goldNow.toLocaleString('pt-BR') : '' }}</div>
        </div>
      </div>

      <!-- Bag (inventory icons) -->
      <div class="live-bag">
        <div class="live-kicker">
          <i class="ph ph-backpack"></i> Inventário
          <span v-if="live.bag.length" class="live-bag-count">({{ live.bag.length }})</span>
        </div>
        <div class="live-bag-grid">
          <div v-if="!live.connected || !live.profile" class="live-bag-reconnect">
            <span><i class="ph ph-info"></i> Conecte o save para ver o inventário</span>
            <button class="live-btn ghost sm" @click="live.connect()"><i class="ph ph-link"></i> Reconectar save</button>
          </div>
          <div v-else-if="!live.bag.length" class="live-bag-reconnect">
            <span><i class="ph ph-info"></i> Inventário vazio.</span>
          </div>
          <div
            v-for="item in live.bag"
            :key="item.k + item.n"
            class="live-bag-item"
            :class="`g-${item.g}`"
            @mouseenter="showItemTooltip(item, $event)"
            @mouseleave="hideItemTooltip"
            @touchstart.passive="showItemTooltip(item, $event)"
            @touchend.passive="hideItemTooltip"
          >
            <img v-if="item.ic" :src="`/icons/${item.ic}`" :alt="item.n" @error="onBagImgError($event)" />
            <div v-else class="live-bag-ic"><i class="ph ph-sword"></i></div>
            <div v-if="item.tr" class="live-bag-steam-badge">
              <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.186.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.606 0 11.979 0zM7.54 18.21l-1.473-.61a2.507 2.507 0 001.418 1.418l.055-.808zm3.842-2.223a2.508 2.508 0 00-2.854-2.487l1.532.635a1.863 1.863 0 01-.014 3.429l-1.473.61a2.508 2.508 0 002.809-2.187zm5.817-10.49a3.016 3.016 0 00-3.013 3.016 3.016 3.016 0 003.013 3.015 3.016 3.016 0 003.016-3.015 3.017 3.017 0 00-3.016-3.016zm.001 5.545a2.532 2.532 0 01-2.531-2.529 2.532 2.532 0 012.531-2.53 2.533 2.533 0 012.532 2.53 2.532 2.532 0 01-2.532 2.529z"/></svg>
            </div>
          </div>

          <!-- Item tooltip/popup -->
          <Teleport to="body">
            <div v-if="itemTooltip.visible" class="live-item-tooltip" :style="itemTooltip.style">
              <div class="live-item-tt-name">{{ itemTooltip.item?.pt || itemTooltip.item?.n }}</div>
              <div v-if="itemTooltip.item?.g" class="sv-grade-badge" :class="`sv-badge-${itemTooltip.item.g}`">{{ SV_GRADE_PT[itemTooltip.item.g] || itemTooltip.item.g }}</div>
              <div class="live-item-tt-price">
                <template v-if="live.itemPrices[String(itemTooltip.item?.k)] === undefined">
                  <span class="live-item-tt-loading">calculando…</span>
                </template>
                <template v-else-if="live.itemPrices[String(itemTooltip.item?.k)]">
                  <span class="live-item-tt-brl">{{ live.itemPrices[String(itemTooltip.item?.k)]?.brl }}</span>
                </template>
                <template v-else>
                  <span class="live-item-tt-notrade">Não precificado</span>
                </template>
              </div>
              <a v-if="itemTooltip.item?.tr && itemTooltip.item?.n"
                :href="`https://steamcommunity.com/market/listings/3678970/${encodeURIComponent(itemTooltip.item.n)}`"
                target="_blank" rel="noopener" class="live-item-tt-market">
                <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.186.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.606 0 11.979 0zM7.54 18.21l-1.473-.61a2.507 2.507 0 001.418 1.418l.055-.808zm3.842-2.223a2.508 2.508 0 00-2.854-2.487l1.532.635a1.863 1.863 0 01-.014 3.429l-1.473.61a2.508 2.508 0 002.809-2.187zm5.817-10.49a3.016 3.016 0 00-3.013 3.016 3.016 3.016 0 003.013 3.015 3.016 3.016 0 003.016-3.015 3.017 3.017 0 00-3.016-3.016zm.001 5.545a2.532 2.532 0 01-2.531-2.529 2.532 2.532 0 012.531-2.53 2.533 2.533 0 012.532 2.53 2.532 2.532 0 01-2.532 2.529z"/></svg>
                Market
              </a>
            </div>
          </Teleport>
        </div>
      </div>

      <!-- Change history -->
      <div class="live-history">
        <div class="live-kicker">Mudanças recentes no SaveFile_Live.es3</div>
        <div class="live-history-list">
          <div v-if="!live.history.length" class="live-hist-empty">Sem mudanças ainda. Deixe o jogo rodando…</div>
          <div v-for="h in live.history" :key="h.ts" class="live-hist-row">
            <span class="lt">{{ new Date(h.ts).toLocaleTimeString('pt-BR') }}</span>
            <span v-if="h.dxp"   class="lxp">  +{{ live.liveFmtBig(h.dxp) }} XP</span>
            <span v-if="h.dgold" class="lgold"> +{{ live.liveFmtBig(h.dgold) }} ouro</span>
          </div>
        </div>
      </div>
    </div>

    <!-- How-it-works (shown when not connected) -->
    <div v-if="!live.connected" class="live-intro">
      <h2><i class="ph ph-pulse"></i> Como funciona o acompanhamento ao vivo</h2>
      <p>Veja seu <b>XP/hora</b>, <b>Ouro/hora</b> e os ganhos da sessão em tempo real — e acompanhe do celular onde você estiver. É <b>somente leitura</b> do save: não altera nada no jogo, sem risco de ban.</p>
      <div class="live-how">
        <div class="live-how-step">
          <div class="live-how-ic"><i class="ph ph-desktop"></i></div>
          <div class="live-how-txt">
            <b>1. No computador <span class="live-how-tag">onde o jogo roda</span></b>
            <span>Entre com sua conta, clique em <b>"Conectar save ao vivo"</b> e selecione o arquivo <code>SaveFile_Live.es3</code> — só na primeira vez. Depois é só <b>deixar o jogo aberto</b> e <b>esta aba do Chrome aberta</b>.</span>
            <span class="live-how-note"><i class="ph ph-browser"></i> Precisa ser <b>Chrome ou Edge no computador</b>.</span>
            <GamePathHint file="SaveFile_Live.es3" />
          </div>
        </div>
        <div class="live-how-step">
          <div class="live-how-ic"><i class="ph ph-device-mobile"></i></div>
          <div class="live-how-txt">
            <b>2. No celular <span class="live-how-tag">ou qualquer aparelho</span></b>
            <span>Abra este site, entre com <b>a mesma conta</b> e pronto — o perfil e o farm aparecem ao vivo. <b>Não precisa enviar save nenhum</b> aqui.</span>
          </div>
        </div>
      </div>
      <p class="live-intro-warn"><i class="ph ph-info"></i> Enquanto o PC estiver com o jogo + a aba do Chrome abertos, o celular atualiza sozinho.</p>
    </div>

    </template><!-- end v-else-if auth.currentUser -->

  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useLiveStore } from '@/stores/live.js'
import { useAuthStore } from '@/stores/auth.js'
import AuthForm     from '@/components/AuthForm.vue'
import GamePathHint from '@/components/GamePathHint.vue'
import { useProfileStore } from '@/stores/profile.js'
import { profDecodeStage, PROF_CLASS_GIF, SV_GRADE_PT } from '@/utils/saveMeta.js'

const live = useLiveStore()
const auth = useAuthStore()
const ps   = useProfileStore()

// Session timer display (ticks every second)
const now = ref(Date.now())
let clockTimer = null

onMounted(async () => {
  await live.init()
  clockTimer = setInterval(() => { now.value = Date.now() }, 1000)
  if (auth.currentUser) {
    live.startListening()
    if (!ps.profileData) ps.loadProfile(auth.currentUser.uid)
  }
})

watch(() => auth.currentUser, user => {
  if (user && !ps.profileData) ps.loadProfile(user.uid)
})

onUnmounted(() => {
  clearInterval(clockTimer)
})

// Re-start/stop Firebase listener when auth state changes
watch(() => auth.currentUser, user => {
  if (user) live.startListening()
  else      live.stopListening()
})

// Stale if connected but last history entry is older than 15 minutes
const STALE_MS = 15 * 60 * 1000
const isStale = computed(() => {
  if (!live.connected) return false
  const lastTs = live.history[0]?.ts
  if (!lastTs) return false
  return (now.value - lastTs) > STALE_MS
})

const sessionDurDisplay = computed(() => {
  if (!live.session.startTs) return '0s'
  return live.liveFmtDur(now.value - live.session.startTs)
})

const sessionStartDisplay = computed(() => {
  if (!live.session.startTs) return '—'
  return new Date(live.session.startTs).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
})

const profName = computed(() =>
  ps.profileData?.displayName || auth.currentUser?.displayName || auth.currentUser?.email?.split('@')[0] || 'Jogador'
)

const avatarSrc = computed(() =>
  ps.profileData?.avatarUrl || auth.currentUser?.photoURL || null
)

const profMeta = computed(() => {
  const m = live.profile?.meta
  if (!m) return ''
  const parts = []
  if (m.activeTs) parts.push('Ativo ' + new Date(m.activeTs).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }))
  parts.push('Tempo de jogo: ' + live.liveFmtDur((m.playTime || 0) * 1000))
  if (m.version) parts.push('v' + m.version)
  return parts.join(' · ')
})

function fmtBrl(cents) {
  return (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function onBagImgError(e) {
  e.target.parentElement.innerHTML = '<i class="ph ph-sword live-bag-ic"></i>'
}

// ── Item tooltip ──────────────────────────────────────────────────
const itemTooltip = ref({ visible: false, item: null, style: {} })
let _ttHideTimer = null

function showItemTooltip(item, event) {
  clearTimeout(_ttHideTimer)
  const rect = event.currentTarget.getBoundingClientRect()
  // Use fixed positioning — viewport coords, no scroll offset needed
  let top  = rect.top - 8
  let left = rect.right + 8
  if (left + 220 > window.innerWidth) left = rect.left - 228
  if (top + 120 > window.innerHeight) top = window.innerHeight - 130
  itemTooltip.value = {
    visible: true,
    item,
    style: { top: top + 'px', left: left + 'px' },
  }
}

function hideItemTooltip() {
  _ttHideTimer = setTimeout(() => { itemTooltip.value.visible = false }, 120)
}


// ── Inventory modal ──────────────────────────────────────────────
const showInvModal  = ref(false)
const invSearch     = ref('')
const invGrade      = ref('')

const GRADES = [
  { k: 'COMMON',    pt: 'Comum'     },
  { k: 'UNCOMMON',  pt: 'Incomum'   },
  { k: 'RARE',      pt: 'Raro'      },
  { k: 'LEGENDARY', pt: 'Lendário'  },
  { k: 'IMMORTAL',  pt: 'Imortal'   },
  { k: 'ARCANA',    pt: 'Arcana'    },
  { k: 'BEYOND',    pt: 'Beyond'    },
  { k: 'CELESTIAL', pt: 'Celestial' },
  { k: 'DIVINE',    pt: 'Divino'    },
  { k: 'COSMIC',    pt: 'Cósmico'   },
]

const GRADE_ORDER = ['COSMIC','DIVINE','CELESTIAL','BEYOND','ARCANA','IMMORTAL','LEGENDARY','RARE','UNCOMMON','COMMON','']

const filteredBag = computed(() => {
  let list = live.stash || []
  if (invGrade.value) list = list.filter(i => i.g === invGrade.value)
  if (invSearch.value.trim()) {
    const q = invSearch.value.trim().toLowerCase()
    list = list.filter(i => (i.pt || i.n || '').toLowerCase().includes(q))
  }
  return [...list].sort((a, b) => GRADE_ORDER.indexOf(a.g) - GRADE_ORDER.indexOf(b.g))
})

const invMostValuable = computed(() => {
  const list = live.stash || []
  if (!list.length) return null
  for (const grade of GRADE_ORDER) {
    const found = list.find(i => i.g === grade)
    if (found) return found
  }
  return list[0]
})

function openInvModal() {
  invSearch.value = ''
  invGrade.value  = ''
  showInvModal.value = true
}

// ── Runes modal ──────────────────────────────────────────────────
const showRuneModal = ref(false)
const runeFilter    = ref('all')

const RUNE_FILTERS = [
  { k: 'all',      label: 'Todas'           },
  { k: 'progress', label: 'Em progresso'    },
  { k: 'maxed',    label: 'Máximas'         },
  { k: 'locked',   label: 'Não investidas'  },
]

const filteredRunes = computed(() => {
  const list = live.runes || []
  if (runeFilter.value === 'maxed')    return list.filter(r => r.lv >= r.max && r.max > 0)
  if (runeFilter.value === 'progress') return list.filter(r => r.lv > 0 && r.lv < r.max)
  if (runeFilter.value === 'locked')   return list.filter(r => r.lv === 0)
  return list
})

const runeSummary = computed(() => {
  const list = live.runes || []
  return {
    points:   list.reduce((s, r) => s + r.lv, 0),
    maxed:    list.filter(r => r.lv >= r.max && r.max > 0).length,
    progress: list.filter(r => r.lv > 0 && r.lv < r.max).length,
    locked:   list.filter(r => r.lv === 0).length,
  }
})

function openRuneModal() {
  runeFilter.value = 'all'
  showRuneModal.value = true
}
</script>
