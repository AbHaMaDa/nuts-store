import {
  Card,
  CardContent,
  CardHeader,
  CardTitle
} from '@components/common/ui/Card.js';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle
} from '@components/common/ui/Item.js';
import {
  RadioGroup,
  RadioGroupItem
} from '@components/common/ui/RadioGroup.js';
import {
  useCheckout,
  useCheckoutDispatch
} from '@components/frontStore/checkout/CheckoutContext.js';
import { normalizeTelephoneInput } from '@components/frontStore/customer/address/addressFormLogic.js';
import { useAddressSchema } from '@components/frontStore/customer/address/useAddressSchema.js';
import { _ } from '@evershop/evershop/lib/locale/translate/_';
import { Package } from 'lucide-react';
import React from 'react';
import { useWatch } from 'react-hook-form';

/**
 * Theme override of core's ShippingMethods (same path, so it shadows core).
 *
 * Differences from core, everything else is core's code:
 *  1. When exactly one shipping method is offered, it is shown selected
 *     right away. Saving it to the cart runs the address form's validation
 *     (core's `updateShipment`), which would flag every still-empty field
 *     red, so that save waits until every required address field is filled
 *     and passes its pattern. The hidden `shippingMethod` input is kept
 *     mounted during a re-quote so the selection survives it.
 *  2. After a method is chosen, later edits to the address (the shopper
 *     finishing the address line, fixing a phone digit) are written to the
 *     checkout data. Core snapshots the address once, at selection time, so
 *     with auto-selection that snapshot could hold a half-typed field.
 */
const text = (value) =>
  value === undefined || value === null ? '' : String(value);

/** True when every required field is filled and every pattern passes. */
function isAddressComplete(schema, values) {
  if (!schema || !values || text(values.country).trim() === '') {
    return false;
  }
  return schema.fields.every((field) => {
    const raw = values[field.id];
    const value = text(raw).trim();
    if (field.required && value === '') {
      return false;
    }
    if (value !== '' && field.pattern) {
      try {
        const regex = new RegExp(field.pattern.regex);
        return regex.test(
          field.type === 'tel' ? normalizeTelephoneInput(raw) : text(raw)
        );
      } catch {
        return true;
      }
    }
    return true;
  });
}

/**
 * A detached copy of the form's shipping address. Never hand the checkout
 * state the form's own object: the checkout reducer (Immer) freezes what it
 * stores, and react-hook-form writes into that same object on every
 * keystroke.
 */
function addressSnapshot(form) {
  const values = form.getValues('shippingAddress');
  return values ? JSON.parse(JSON.stringify(values)) : values;
}

/** Replaces a frozen address object inside the form with an unfrozen copy. */
function releaseFrozenAddress(form) {
  // `setValue` skips a deep-equal value, so swap the object in the form's
  // value store directly (`control._formValues` is that live object).
  const store = form.control?._formValues;
  const values = store?.shippingAddress;
  if (values && typeof values === 'object' && Object.isFrozen(values)) {
    store.shippingAddress = JSON.parse(JSON.stringify(values));
  }
}

// Skeleton component for loading state
function ShippingMethodSkeleton() {
  return (
    <div className="shipping-method-skeleton">
      {[1, 2, 3, 4].map((index) => (
        <div
          key={index}
          className="border border-border rounded-lg p-4 mb-3 animate-pulse"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-4 h-4 bg-muted rounded-full"></div>
              <div className="space-y-2">
                <div className="h-4 bg-muted rounded w-20"></div>
                <div className="h-3 bg-muted rounded w-40"></div>
              </div>
            </div>
            <div className="text-right space-y-1">
              <div className="h-3 bg-muted rounded w-12"></div>
              <div className="h-4 bg-muted rounded w-16"></div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ShippingMethods({
  methods,
  shippingAddress,
  addressReady,
  isLoading,
  onSelect
}) {
  const ready = addressReady ?? Boolean(shippingAddress?.country);
  const { form, checkoutData } = useCheckout();
  const { updateCheckoutData } = useCheckoutDispatch();
  // Any checkout-state update may have frozen the form's address object (see
  // `releaseFrozenAddress`); undo that before the shopper's next keystroke.
  React.useEffect(() => {
    releaseFrozenAddress(form);
  }, [checkoutData]);
  const { formState, setValue, watch } = form;
  const [isProcessing, setIsProcessing] = React.useState(false);
  const currentValue = watch('shippingMethod');

  const handleMethodSelect = async (method) => {
    if (!onSelect) {
      // If no onSelect function provided, allow normal behavior
      setValue('shippingMethod', method.code);
      form.clearErrors('shippingMethod');
      return true;
    }
    if (isProcessing || formState.disabled) {
      return false;
    }
    try {
      setIsProcessing(true);
      const result = await Promise.resolve(onSelect(method));
      // Core's `onSelect` stores the form's own address object in the
      // checkout state, which Immer freezes; the form then throws on the
      // next keystroke ("Cannot assign to read only property"). Give the
      // form a fresh, unfrozen copy of its values.
      releaseFrozenAddress(form);
      if (result) {
        // Only update the form value if onSelect returns true. Clear a
        // "please select a shipping method" error left by an earlier submit.
        setValue('shippingMethod', method.code);
        form.clearErrors('shippingMethod');
      }
      // If result is false, keep the current selection
      return Boolean(result);
    } catch (error) {
      // Keep the current selection on error
      return false;
    } finally {
      setIsProcessing(false);
    }
  };

  // ---- 1. Auto-select the only method, once the address passes silently ----
  // useWatch, never `watch('shippingAddress')`: a render-time watch() on the
  // address marks it globally watched in react-hook-form, after which core
  // Shipment's own useWatch stops seeing changes and the shipping re-quote
  // never runs again (e.g. city typed first, governorate picked after).
  const watchedAddress = useWatch({
    control: form.control,
    name: 'shippingAddress'
  });
  const { schema } = useAddressSchema(
    watchedAddress?.country || shippingAddress?.country?.code || null,
    'shipping'
  );
  const onlyMethod = methods?.length === 1 ? methods[0] : undefined;
  const addressComplete = isAddressComplete(schema, watchedAddress);
  // 0. The address changed and the selected method is no longer offered
  //    (e.g. another governorate, outside that method's zone): drop the stale
  //    selection so the order cannot go out with the old method and cost.
  React.useEffect(() => {
    if (isLoading || isProcessing || !currentValue || !Array.isArray(methods)) {
      return;
    }
    if (!methods.some((m) => m.code === currentValue)) {
      setValue('shippingMethod', '');
      updateCheckoutData({ shippingMethod: undefined, shippingProvider: undefined });
    }
  }, [isLoading, isProcessing, currentValue, methods]);

  // 1a. Show it selected as soon as it is the only option, even while the
  //     rest of the address is still empty. This only sets the form value and
  //     the checkout data (sent with the order); it runs no validation, so no
  //     field turns red.
  React.useEffect(() => {
    if (
      isLoading ||
      isProcessing ||
      formState.disabled ||
      !onlyMethod ||
      currentValue === onlyMethod.code
    ) {
      return;
    }
    setValue('shippingMethod', onlyMethod.code);
    form.clearErrors('shippingMethod');
    updateCheckoutData({
      shippingMethod: onlyMethod.code,
      shippingProvider: onlyMethod.providerCode,
      shippingAddress: addressSnapshot(form)
    });
  }, [isLoading, isProcessing, formState.disabled, onlyMethod?.code, currentValue]);

  // 1b. Save address + method to the cart (so the order summary includes the
  //     shipping cost) once the address is complete, i.e. once core's
  //     validation in `onSelect` passes silently. Once per address; an
  //     address that failed is not retried in a loop (a click still works).
  const syncedKey = React.useRef(null);
  const failedKey = React.useRef(null);
  const syncKey = `${onlyMethod?.code ?? ''}|${JSON.stringify(
    watchedAddress ?? {}
  )}`;
  React.useEffect(() => {
    if (
      isLoading ||
      isProcessing ||
      formState.disabled ||
      !onlyMethod ||
      !addressComplete ||
      syncedKey.current === syncKey ||
      failedKey.current === syncKey
    ) {
      return undefined;
    }
    // Let the shipping re-quote that the checkout starts 800 ms after the
    // last address change go first.
    const timer = setTimeout(async () => {
      const ok = await handleMethodSelect(onlyMethod);
      if (ok) {
        syncedKey.current = syncKey;
      } else {
        failedKey.current = syncKey;
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [
    isLoading,
    isProcessing,
    formState.disabled,
    onlyMethod?.code,
    addressComplete,
    syncKey
  ]);

  // ---- 2. Keep the checkout data's address current after a method is set ----
  const lastSyncedAddress = React.useRef(null);
  React.useEffect(() => {
    if (!currentValue || !watchedAddress || isProcessing) {
      return undefined;
    }
    const serialized = JSON.stringify(watchedAddress);
    if (lastSyncedAddress.current === serialized) {
      return undefined;
    }
    const timer = setTimeout(() => {
      lastSyncedAddress.current = serialized;
      updateCheckoutData({ shippingAddress: addressSnapshot(form) });
    }, 500);
    return () => clearTimeout(timer);
  }, [currentValue, watchedAddress, isProcessing]);

  return (
    <div
      className="checkout-shipment"
      aria-invalid={formState.errors.shippingMethod ? 'true' : 'false'}
      tabIndex={-1}
    >
      <Card className="rounded-lg border border-border shadow-none ring-0">
        <CardHeader>
          <CardTitle>
            <div className="flex items-center gap-2">
              <Package className="w-5 h-5" />
              <span>{_('Shipping Method')}</span>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Outside the loading branch (core has it inside): the skeleton
              shown during a re-quote would unmount it and the form would
              drop the selected method. */}
          <input
            type="hidden"
            {...form.register('shippingMethod', { required: true })}
            defaultValue={currentValue}
          />
          {isLoading ? (
            <ShippingMethodSkeleton />
          ) : (
            <>
              <div className="shipping-methods-list">
                {methods?.length === 0 ? (
                  <div className="text-left">
                    {!ready ? (
                      <div>
                        <div className="text-sm">
                          {_(
                            'Available shipping methods will appear once you provide your address details'
                          )}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="mb-2">
                          {_('No shipping methods available')}
                        </div>
                        <div className="text-sm">
                          {_(
                            'No shipping options are available for your location'
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <RadioGroup
                    value={currentValue ?? ''}
                    onValueChange={(value) => {
                      const method = methods.find((m) => m.code === value);
                      if (method) {
                        handleMethodSelect(method);
                      } else {
                        setValue('shippingMethod', value);
                      }
                    }}
                  >
                    {methods.map((method) => (
                      // The whole card selects the method, not just the radio
                      // dot. Base UI radios react only to pointer events on
                      // their own [role="radio"] element — a wrapping <label>
                      // cannot activate them — so the card carries a click
                      // handler; clicks on the radio itself are skipped
                      // (its own handler fires onValueChange) to avoid
                      // double-firing. The <label> stays for the radio's
                      // accessible name (method + price).
                      <Item
                        key={method.code}
                        render={<label />}
                        onClick={(e) => {
                          if (e.target.closest('[role="radio"]')) {
                            return;
                          }
                          if (!isProcessing && currentValue !== method.code) {
                            handleMethodSelect(method);
                          }
                        }}
                        className={`cursor-pointer transition-colors ${
                          currentValue === method.code
                            ? 'border-primary bg-primary-foreground/10 hover:border-primary'
                            : 'border-border'
                        } ${
                          isProcessing ? 'opacity-50 cursor-not-allowed' : ''
                        }`}
                      >
                        <ItemContent>
                          <ItemTitle>
                            <div className="flex items-center gap-2">
                              <RadioGroupItem
                                id={`shipping-method-${method.code}`}
                                value={method.code}
                                disabled={isProcessing}
                              />
                              <span className="select-none">
                                {method.name}
                              </span>
                            </div>
                          </ItemTitle>
                          {method.description && (
                            <ItemDescription>
                              {method.description}
                            </ItemDescription>
                          )}
                        </ItemContent>
                        <ItemActions>
                          {method.cost ? (
                            <>
                              {method.cost.value > 0 ? (
                                <div className="font-medium">
                                  {method.cost.text}
                                </div>
                              ) : (
                                <>
                                  <div className="text-sm text-muted-foreground line-through">
                                    {method.cost.text}
                                  </div>
                                  <div className="font-medium text-primary uppercase">
                                    {_('Free')}
                                  </div>
                                </>
                              )}
                            </>
                          ) : (
                            <div className="font-medium text-foreground">
                              {_('Contact for pricing')}
                            </div>
                          )}
                        </ItemActions>
                      </Item>
                    ))}
                  </RadioGroup>
                )}
              </div>
              {formState.errors.shippingMethod && (
                <div className="text-destructive text-sm mt-2">
                  {formState.errors.shippingMethod?.message?.toString() ||
                    _('Please select a shipping method')}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
