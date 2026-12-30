import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useVaultStore, configureVaultStorage } from '../src/state/vaultStore';
import { useUiStore } from '../src/state/uiStore';
import { MemoryStorage } from '../src/storage/IndexedDbStorage';
import { createDefaultSnapshot } from '../src/storage/defaultSnapshot';
import { FilterPanel } from '../src/components/FilterPanel';
import type { ExperienceNode } from '../src/core/types';

const nodes: ExperienceNode[] = [
  {
    id: 'exp.a.one',
    name: '看日出',
    summary: '山顶等天亮',
    categoryPath: ['自然与户外', '观星观天'],
    tags: ['早起', '户外'],
    dimensions: {
      cost: 1,
      time: 2,
      energy: 2,
      social: 0,
      risk: 1,
      setting: 'outdoor',
      ageRange: 'all',
    },
    relations: [],
  },
];

describe('FilterPanel + uiStore', () => {
  beforeEach(async () => {
    useUiStore.setState({
      selectedNodeId: null,
      search: '',
      filter: {
        categories: [],
        tags: [],
        costMax: null,
        timeMax: null,
        energyMax: null,
        socialMax: null,
        riskMax: null,
        settings: [],
        ageRanges: [],
        statuses: [],
      },
      showHidden: false,
      mobileTab: 'map',
      drawerOpen: false,
      sidePanel: 'filter',
      toasts: [],
      bridgeA: null,
      bridgeB: null,
    });
    configureVaultStorage(new MemoryStorage(() => createDefaultSnapshot('dev-test')));
    await useVaultStore.getState().init();
  });

  it('点击分类 chip 写入筛选状态', async () => {
    const user = userEvent.setup();
    render(
      <FilterPanel
        nodes={nodes}
        resultCount={1}
        showHidden={false}
        onToggleHidden={() => undefined}
      />,
    );
    await user.click(screen.getByRole('button', { name: '自然与户外' }));
    expect(useUiStore.getState().filter.categories).toEqual(['自然与户外']);
  });

  it('重置按钮清空筛选', async () => {
    const user = userEvent.setup();
    useUiStore
      .getState()
      .setFilter({ ...useUiStore.getState().filter, categories: ['自然与户外'] });
    render(
      <FilterPanel
        nodes={nodes}
        resultCount={0}
        showHidden={false}
        onToggleHidden={() => undefined}
      />,
    );
    await user.click(screen.getByRole('button', { name: '重置全部筛选' }));
    expect(useUiStore.getState().filter.categories).toEqual([]);
  });
});
