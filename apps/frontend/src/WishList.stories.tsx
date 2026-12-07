import type { Meta, StoryObj } from '@storybook/react-vite';
import { WishListPreview } from '../.storybook/WishListPreview';

const meta = {
  title: 'やりたいことリスト',
  component: WishListPreview,
  parameters: {
    layout: 'fullscreen',
    controls: { disable: true },
    viewport: {
      options: {
        iphone16: {
          name: 'iPhone 16',
          styles: { width: '393px', height: '852px' },
        },
      },
    },
  },
} satisfies Meta<typeof WishListPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = { name: 'PCで操作する' };
export const IPhone16: Story = {
  name: 'iPhone 16で操作する',
  globals: { viewport: { value: 'iphone16', isRotated: false } },
};
export const Empty: Story = {
  name: '空のリスト',
  args: { empty: true },
};
