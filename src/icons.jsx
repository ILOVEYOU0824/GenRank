// 아이콘은 Phosphor 한 가족만 쓴다
import {
  GiftIcon, CopyIcon, TrendUpIcon, BinocularsIcon, CaretLeftIcon, CaretRightIcon,
  CookieIcon, DropIcon, DiamondIcon, HandbagIcon, HandSoapIcon, WineIcon, BrandyIcon, PillIcon,
  ShareNetworkIcon, ImageSquareIcon, ShoppingBagIcon, ArrowUpRightIcon, ArrowClockwiseIcon, MagnifyingGlassIcon,
} from '@phosphor-icons/react';

const p = { 'aria-hidden': true, focusable: false };
export const Logo = () => <GiftIcon {...p} weight="fill" className="logo" />;
export const IconShield = () => <CopyIcon {...p} weight="bold" />; // 겹침 = 똑같은 것이 겹친 모양
export const IconTrend = () => <TrendUpIcon {...p} weight="bold" />;
export const IconGem = () => <BinocularsIcon {...p} weight="bold" />;
export const IconBack = () => <CaretLeftIcon {...p} weight="bold" />;
export const IconNext = () => <CaretRightIcon {...p} weight="bold" />;
export const IconShare = () => <ShareNetworkIcon {...p} weight="bold" />;
export const IconImage = () => <ImageSquareIcon {...p} weight="bold" />;
export const IconOut = () => <ArrowUpRightIcon {...p} weight="bold" />;
export const IconBag = () => <ShoppingBagIcon {...p} weight="duotone" />;
export const IconSearch = () => <MagnifyingGlassIcon {...p} weight="bold" />;
export const IconRetry = () => <ArrowClockwiseIcon {...p} weight="bold" />;

const CAT = {
  chocolate: CookieIcon, perfume: DropIcon, jewelry: DiamondIcon, accessories: HandbagIcon,
  bodycare: HandSoapIcon, wine: WineIcon, whisky: BrandyIcon, vitamins: PillIcon,
};
export function CatIcon({ k }) {
  const C = CAT[k] ?? GiftIcon;
  return <C {...p} weight="duotone" />;
}
