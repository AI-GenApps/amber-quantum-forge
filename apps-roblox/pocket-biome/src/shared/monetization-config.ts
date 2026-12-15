export const DOUBLE_EARN_PASS_ID = 0;
export const COIN_BUNDLE_PRODUCT_ID = 0;
export const COIN_BUNDLE_GRANT = 500;

export function getCoinBundleGrant(productId: number): number | undefined {
    return productId > 0 && productId === COIN_BUNDLE_PRODUCT_ID ? COIN_BUNDLE_GRANT : undefined;
}

export function isDoubleEarnPassEnabled(): boolean {
    return DOUBLE_EARN_PASS_ID > 0;
}

export function isCoinBundleEnabled(): boolean {
    return COIN_BUNDLE_PRODUCT_ID > 0;
}
