import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  title: 'Gift Tiers',
  slug: 'gift-tiers',
  scenes: [
    {
      id: 'step-1',
      say: ['Forty thousand dollars across fifty-four clients: without clear tiers, every account manager argues for their own list and top clients get the same bottle three years running.'],
      run: async (h) => {
        const page = h.page;
        await h.goto('/');
        await page.getByTestId('etagere-svg').waitFor();
      },
    },
    {
      id: 'step-2',
      say: ['This Parisian marble-and-brass étagère places every eligible client on its tier shelf, sized by exact water-filled allocation.'],
      run: async (h) => {
        await h.pause(600);
      },
    },
    {
      id: 'step-3',
      say: ['Switching to the Unpicked lens highlights clients still waiting for a gift selection.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Unpicked/ }));
      },
    },
    {
      id: 'step-4',
      say: ['The Over-budget lens surfaces gifts exceeding their allocation by more than ten percent.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Over-budget/ }));
      },
    },
    {
      id: 'step-5',
      say: ['Clicking a Today exception focuses that client token and shows its allocation, utilisation, and prior-year gifts.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('button', { name: /over allocation/i }).first());
        await page.getByTestId('client-inspector').waitFor();
      },
    },
    {
      id: 'step-6',
      say: ['Switching to Account manager view scopes the étagère strictly to that manager’s clients.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('radiogroup', { name: 'View as' }).getByRole('radio', { name: /Account manager/ }));
        await h.pause(400);
        await h.click(page.getByRole('radiogroup', { name: 'View as' }).getByRole('radio', { name: /Programme owner/ }));
      },
    },
    {
      id: 'step-7',
      say: ['In the Observatory, adjusting a tier cut-off previews winners and losers purely before anything is saved.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('link', { name: 'Observatory' }));
        await h.fill(page.getByLabel('Crown min score'), '75');
        await page.getByTestId('whatif-deltas-table').waitFor();
      },
    },
    {
      id: 'step-8',
      say: ['In the Almanac, entering a gift sent within the last three years is blocked immediately and names the year it was sent.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('link', { name: 'Almanac' }));
        await page.getByLabel('Gift item').waitFor();
      },
    },
    {
      id: 'step-9',
      say: ['Finally, the Ephemeris exports the complete allocation ledger to CSV, summing to the exact cent.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('link', { name: 'Ephemeris' }));
        await page.getByRole('button', { name: 'Download CSV' }).waitFor();
      },
    },
  ],
};
