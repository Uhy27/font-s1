<script setup>
import { onMounted, ref } from "vue";
import { rewardsService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { formatDate } from "@/utils/format.js";
import { useAuth } from "@/composables/useAuth.js";
import { useToast } from "@/composables/useToast.js";
import LoadingState from "@/components/common/LoadingState.vue";
import EmptyState from "@/components/common/EmptyState.vue";

const { isAuthenticated, refreshUser } = useAuth();
const toast = useToast();

const isLoading = ref(false);
const rewards = ref(null);
const redeemingId = ref("");

const loadRewards = async () => {
  if (!isAuthenticated.value) return;
  isLoading.value = true;
  try {
    const { data } = await rewardsService.getRewards();
    rewards.value = data.data;
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    isLoading.value = false;
  }
};

onMounted(loadRewards);

const redeem = async (rewardId) => {
  redeemingId.value = rewardId;
  try {
    const { data } = await rewardsService.redeem(rewardId);
    toast.success(`Đổi thưởng thành công! Mã voucher của bạn: ${data.data.voucher.code}`);
    await Promise.all([loadRewards(), refreshUser()]);
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    redeemingId.value = "";
  }
};
</script>

<template>
  <div class="container py-4">
    <h2 class="fw-bold mb-4">Khách hàng thân thiết &amp; Tích điểm</h2>

    <EmptyState
      v-if="!isAuthenticated"
      icon="🎁"
      title="Đăng nhập để xem điểm thưởng"
      description="Tích điểm cho mọi đơn hàng hoàn tất và đổi lấy voucher mua sắm hấp dẫn."
      action-label="Đăng nhập ngay"
      action-to="/login"
    />

    <LoadingState v-else-if="isLoading" text="Đang tải thông tin điểm thưởng..." />

    <template v-else-if="rewards">
      <div class="row g-4 mb-4">
        <div class="col-md-4">
          <div class="df-card p-4 bg-dark text-white h-100">
            <div class="small text-white-50">Số điểm hiện tại</div>
            <div class="display-5 fw-bold my-2" style="color: var(--df-accent)">{{ rewards.points }} điểm</div>
            <span class="badge text-bg-warning">Hạng thành viên: {{ rewards.tier }}</span>
          </div>
        </div>
        <div class="col-md-8">
          <div class="df-card p-4 h-100">
            <h6 class="fw-bold mb-2">Quy tắc tích điểm &amp; phân hạng</h6>
            <p class="small text-muted mb-2">{{ rewards.rules.earnRate }}</p>
            <div class="d-flex gap-3 flex-wrap small">
              <span v-for="t in rewards.rules.tiers" :key="t.name" class="badge text-bg-light border text-dark px-3 py-2">
                {{ t.name }}: từ {{ t.minPoints }} điểm
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Redeem catalog -->
      <h5 class="fw-bold mb-3">Đổi điểm lấy voucher</h5>
      <div class="row g-3 mb-5">
        <div v-for="item in rewards.catalog" :key="item.id" class="col-md-4">
          <div class="df-card p-4 h-100 d-flex flex-column">
            <h6 class="fw-bold">{{ item.title }}</h6>
            <p class="small text-muted flex-grow-1">{{ item.description }}</p>
            <div class="d-flex justify-content-between align-items-center mt-2">
              <strong style="color: var(--df-accent)">{{ item.pointsCost }} điểm</strong>
              <button
                type="button"
                class="btn btn-sm btn-dark"
                :disabled="rewards.points < item.pointsCost || redeemingId === item.id"
                @click="redeem(item.id)"
              >
                {{ redeemingId === item.id ? "Đang đổi..." : "Đổi quà" }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Personal Vouchers -->
      <div v-if="rewards.personalVouchers && rewards.personalVouchers.length > 0" class="mb-5">
        <h5 class="fw-bold mb-3">Voucher đã đổi của bạn</h5>
        <div class="d-flex flex-wrap gap-2">
          <div v-for="v in rewards.personalVouchers" :key="v.id" class="df-card px-3 py-2 small">
            <strong>{{ v.code }}</strong> — {{ v.name }}
          </div>
        </div>
      </div>

      <!-- History -->
      <h5 class="fw-bold mb-3">Lịch sử cộng / trừ điểm</h5>
      <div v-if="rewards.history.length === 0" class="p-3 bg-light rounded-3 text-muted small">
        Chưa có giao dịch điểm thưởng nào.
      </div>
      <div v-else class="df-card overflow-hidden">
        <table class="table table-sm mb-0">
          <thead class="table-light">
            <tr>
              <th>Thời gian</th>
              <th>Nội dung</th>
              <th class="text-end">Điểm</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="h in rewards.history" :key="h.id">
              <td class="small text-muted">{{ formatDate(h.createdAt, true) }}</td>
              <td class="small">{{ h.note }}</td>
              <td class="text-end fw-bold" :class="h.points >= 0 ? 'text-success' : 'text-danger'">
                {{ h.points >= 0 ? `+${h.points}` : h.points }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>
