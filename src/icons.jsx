// 아이콘은 Phosphor 한 가족만 쓴다
import { CircleIcon,   GiftIcon, CopyIcon, TrendUpIcon, BinocularsIcon, CaretLeftIcon, CaretRightIcon,
  CookieIcon, DropIcon, DiamondIcon, HandbagIcon, HandSoapIcon, WineIcon, BrandyIcon, PillIcon,
  ShareNetworkIcon, ImageSquareIcon, ShoppingBagIcon, ArrowUpRightIcon, ArrowClockwiseIcon,
  CoffeeBeanIcon, TeaBagIcon, JarIcon, DropHalfIcon, SparkleIcon, HairDryerIcon, UserIcon,
  BaseballCapIcon, ClockIcon, SneakerIcon, SunglassesIcon,
  HeadphonesIcon, WatchIcon, SpeakerHifiIcon, GameControllerIcon, CameraIcon, BookOpenIcon,
  HandHeartIcon, MoonStarsIcon, HeartbeatIcon, BarbellIcon,
  CoffeeIcon, CookingPotIcon, ForkKnifeIcon, BedIcon, PottedPlantIcon, LampIcon,
  ChatCircleDotsIcon, GlobeIcon, ChatCircleIcon, FlowerTulipIcon, MapPinIcon, CalendarStarIcon,
  TentIcon, GolfIcon, NotebookIcon, PenNibIcon, SmileyIcon, DiceFiveIcon, PuzzlePieceIcon, PawPrintIcon,
  MagnifyingGlassIcon, ArrowsClockwiseIcon, RankingIcon, UsersThreeIcon, CheckCircleIcon, XIcon, UserIcon as PersonIcon, MinusIcon, PlusIcon,
} from '@phosphor-icons/react';

const p = { 'aria-hidden': true, focusable: false };
export const Logo = () => <GiftIcon {...p} weight="fill" className="logo" />;
export const LogoRing = () => <CircleIcon {...p} weight="bold" className="logo" />;
export const IconShield = () => <CopyIcon {...p} weight="bold" />; // 겹침 = 똑같은 것이 겹친 모양
export const IconTrend = () => <TrendUpIcon {...p} weight="bold" />;
export const IconGem = () => <BinocularsIcon {...p} weight="bold" />;
export const IconBack = () => <CaretLeftIcon {...p} weight="bold" />;
export const IconNext = () => <CaretRightIcon {...p} weight="bold" />;
export const IconShare = () => <ShareNetworkIcon {...p} weight="bold" />;
export const IconImage = () => <ImageSquareIcon {...p} weight="bold" />;
export const IconOut = () => <ArrowUpRightIcon {...p} weight="bold" />;
export const IconBag = () => <ShoppingBagIcon {...p} weight="duotone" />;
export const IconRetry = () => <ArrowClockwiseIcon {...p} weight="bold" />;
export const IconAsk = () => <ChatCircleDotsIcon {...p} weight="bold" />;
export const IconKakao = () => <ChatCircleIcon {...p} weight="fill" />;
export const IconFlower = () => <FlowerTulipIcon {...p} weight="duotone" />;
export const IconPin = () => <MapPinIcon {...p} weight="bold" />;
export const IconSeason = () => <CalendarStarIcon {...p} weight="duotone" />;
export const IconGlobe = () => <GlobeIcon {...p} weight="bold" />;
export const IconFind = () => <MagnifyingGlassIcon {...p} weight="bold" />;
export const IconWeek = () => <ArrowsClockwiseIcon {...p} weight="bold" />;
export const IconRank = () => <RankingIcon {...p} weight="bold" />;
export const IconRoom = () => <UsersThreeIcon {...p} weight="bold" />;
export const IconPerson = () => <PersonIcon {...p} weight="fill" />;
export const IconMinus = () => <MinusIcon {...p} weight="bold" />;
export const IconPlus = () => <PlusIcon {...p} weight="bold" />;
export const IconDone = () => <CheckCircleIcon {...p} weight="fill" />;
export const IconClose = () => <XIcon {...p} weight="bold" />;

const CAT = {
  chocolate: CookieIcon, coffee: CoffeeBeanIcon, tea: TeaBagIcon, wine: WineIcon, whisky: BrandyIcon, makgeolli: JarIcon,
  perfume: DropIcon, bodycare: HandSoapIcon, skincare: DropHalfIcon, lip: SparkleIcon, 'beauty-device': HairDryerIcon, mens: UserIcon,
  jewelry: DiamondIcon, accessories: BaseballCapIcon, bags: HandbagIcon, watches: ClockIcon, shoes: SneakerIcon, eyewear: SunglassesIcon,
  audio: HeadphonesIcon, smartwatch: WatchIcon, speakers: SpeakerHifiIcon, gaming: GameControllerIcon, cameras: CameraIcon, ereader: BookOpenIcon,
  vitamins: PillIcon, massage: HandHeartIcon, sleep: MoonStarsIcon, 'health-monitor': HeartbeatIcon, fitness: BarbellIcon,
  'coffee-machine': CoffeeIcon, kitchen: CookingPotIcon, tableware: ForkKnifeIcon, bedding: BedIcon, decor: PottedPlantIcon, lighting: LampIcon,
  camping: TentIcon, golf: GolfIcon, diary: NotebookIcon, pens: PenNibIcon, figures: SmileyIcon, boardgames: DiceFiveIcon, toys: PuzzlePieceIcon, 'pet-toys': PawPrintIcon,
};
export function CatIcon({ k }) {
  const C = CAT[k] ?? GiftIcon;
  return <C {...p} weight="duotone" />;
}
